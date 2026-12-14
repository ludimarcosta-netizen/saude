import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acesso, auditLog, cidadao, recepcaoFila, recepcaoHistorico, recepcaoSolicitacao, sigtapProcedimento, usuario } from "@/db/schema";
import { fusoPadrao } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { competenciaDe, dataBrasilia, registrarProducao } from "./producao";
import { exigir } from "./rbac";

export const TIPOS_FILA = { CONSULTA: "Consulta(s)", PROCEDIMENTO: "Procedimento(s)", VACINA: "Vacina(s)", GERAL: "Geral" } as const;
export const SITUACOES = { SOLICITADO: "Solicitado", AGENDADO: "Agendado", AGUARDANDO: "Aguardando", ATENDIDO: "Atendido", ENCERRADO: "Encerrado" } as const;
type Situacao = keyof typeof SITUACOES;
const ABERTAS: Situacao[] = ["SOLICITADO", "AGENDADO", "AGUARDANDO"];

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const agora = () => new Date();

export const filaSchema = z.object({
  tipo: z.enum(["CONSULTA", "PROCEDIMENTO", "VACINA", "GERAL"], { error: "Escolha o tipo da fila" }),
  nome: z.string().trim().min(2, "Informe o nome da fila").max(80),
  cor: z.preprocess(vazio, z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida").optional()),
  ativo: z.boolean().default(true),
  procedimentos: z.array(z.string().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos")).max(200).default([]),
});

export const solicitacaoSchema = z.object({
  filaId: z.uuid("Escolha a fila"),
  cidadaoId: z.uuid("Escolha o paciente"),
  procedimento: z.preprocess(vazio, z.string().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos").optional()),
  observacao: z.preprocess(vazio, z.string().trim().max(4000, "A observação aceita até 4000 caracteres").optional()),
  agendamentoData: z.preprocess(vazio, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de agendamento inválida").optional()),
  agendamentoHora: z.preprocess(vazio, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)").optional()),
});

const agendamentoSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data de agendamento inválida"),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)"),
});

async function procedimentosExistem(db: Pick<Db, "select">, codigos: string[]) {
  if (codigos.length === 0) return;
  const ok = await db.select({ c: sigtapProcedimento.codigo }).from(sigtapProcedimento).where(inArray(sigtapProcedimento.codigo, codigos));
  const falta = codigos.filter((c) => !ok.some((o) => o.c === c));
  if (falta.length) throw new Error(`Procedimento fora da tabela SIGTAP: ${falta.slice(0, 3).join(", ")}`);
}

// ---------- Filas (Cadastro de Fila) ----------

export async function listarFilas(db: Db, ator: Ator, apenasAtivas = false) {
  exigir(ator.perfil, "agenda:ler");
  return db.select().from(recepcaoFila)
    .where(and(eq(recepcaoFila.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoFila.excluidoEm), apenasAtivas ? eq(recepcaoFila.ativo, true) : undefined))
    .orderBy(asc(recepcaoFila.tipo), asc(recepcaoFila.nome));
}

export async function salvarFila(db: Db, ator: Ator, entrada: z.input<typeof filaSchema>, id?: string) {
  exigir(ator.perfil, "usuario:gerir");
  const d = filaSchema.parse(entrada);
  const procedimentos = [...new Set(d.procedimentos)];
  await procedimentosExistem(db, procedimentos);
  const igual = await db.select({ id: recepcaoFila.id }).from(recepcaoFila).where(and(eq(recepcaoFila.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoFila.excluidoEm), sql`lower(${recepcaoFila.nome}) = lower(${d.nome})`));
  if (igual.some((x) => x.id !== id)) throw new Error("Já existe uma fila com este nome na unidade");
  return db.transaction(async (tx) => {
    if (id) {
      const [f] = await tx.update(recepcaoFila).set({ ...d, procedimentos, atualizadoEm: agora() }).where(and(eq(recepcaoFila.id, id), eq(recepcaoFila.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoFila.excluidoEm))).returning();
      if (!f) throw new Error("Fila não encontrada");
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "recepcao_fila", entidadeId: f.id, acao: "ALTERACAO", depois: { nome: f.nome, tipo: f.tipo, ativo: f.ativo } });
      return f;
    }
    const [f] = await tx.insert(recepcaoFila).values({ ...d, procedimentos, estabelecimentoId: ator.estabelecimentoId }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "recepcao_fila", entidadeId: f.id, acao: "CRIACAO", depois: { nome: f.nome, tipo: f.tipo } });
    return f;
  });
}

/** Exclusão lógica; recusada enquanto houver solicitação aberta na fila. */
export async function excluirFila(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "usuario:gerir");
  const [abertas] = await db.select({ n: sql<number>`count(*)::int` }).from(recepcaoSolicitacao).where(and(eq(recepcaoSolicitacao.filaId, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm), inArray(recepcaoSolicitacao.situacao, ABERTAS)));
  if (abertas.n > 0) throw new Error(`A fila tem ${abertas.n} solicitação(ões) em aberto; desative-a em vez de excluir`);
  const [f] = await db.update(recepcaoFila).set({ excluidoEm: agora(), ativo: false, atualizadoEm: agora() }).where(and(eq(recepcaoFila.id, id), eq(recepcaoFila.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoFila.excluidoEm))).returning({ id: recepcaoFila.id });
  if (!f) throw new Error("Fila não encontrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "recepcao_fila", entidadeId: id, acao: "EXCLUSAO" });
}

// ---------- Solicitações ----------

async function historico(tx: Pick<Db, "insert">, ator: Ator, solicitacaoId: string, descricao: string, observacao?: string | null) {
  await tx.insert(recepcaoHistorico).values({ solicitacaoId, descricao, observacao: observacao ?? null, usuarioId: ator.usuarioId });
}

function validarAgendamento(data: string, hora: string) {
  const a = agendamentoSchema.parse({ data, hora });
  if (a.data < hoje()) throw new Error("A data de agendamento não pode ser anterior a hoje");
  return a;
}

/** Nova solicitação na fila. Com data e hora de agendamento já nasce AGENDADO. Não admite o mesmo paciente aberto na mesma fila e procedimento. */
export async function registrarSolicitacao(db: Db, ator: Ator, entrada: z.input<typeof solicitacaoSchema>) {
  exigir(ator.perfil, "agenda:escrever");
  const d = solicitacaoSchema.parse(entrada);
  if (!!d.agendamentoData !== !!d.agendamentoHora) throw new Error("Informe a data e a hora do agendamento, ou nenhuma das duas");
  const ag = d.agendamentoData ? validarAgendamento(d.agendamentoData, d.agendamentoHora!) : null;
  return db.transaction(async (tx) => {
    const [fila] = await tx.select().from(recepcaoFila).where(and(eq(recepcaoFila.id, d.filaId), eq(recepcaoFila.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoFila.excluidoEm)));
    if (!fila) throw new Error("Fila não encontrada");
    if (!fila.ativo) throw new Error("A fila está inativa");
    if (d.procedimento) {
      if (fila.procedimentos.length > 0 && !fila.procedimentos.includes(d.procedimento)) throw new Error("Este procedimento não é atendido pela fila escolhida");
      await procedimentosExistem(tx, [d.procedimento]);
    }
    const [paciente] = await tx.select({ id: cidadao.id }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!paciente) throw new Error("Paciente não encontrado");
    // serializa solicitações do mesmo paciente na mesma fila (evita duas abertas iguais sob concorrência)
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`recepcao:${d.filaId}:${d.cidadaoId}`}))`);
    const dup = await tx.select({ id: recepcaoSolicitacao.id }).from(recepcaoSolicitacao).where(and(
      eq(recepcaoSolicitacao.filaId, d.filaId), eq(recepcaoSolicitacao.cidadaoId, d.cidadaoId), isNull(recepcaoSolicitacao.excluidoEm), inArray(recepcaoSolicitacao.situacao, ABERTAS),
      d.procedimento ? eq(recepcaoSolicitacao.procedimento, d.procedimento) : isNull(recepcaoSolicitacao.procedimento)));
    if (dup.length) throw new Error("O paciente já tem solicitação em aberto nesta fila para este procedimento");
    const [s] = await tx.insert(recepcaoSolicitacao).values({
      estabelecimentoId: ator.estabelecimentoId, filaId: d.filaId, cidadaoId: d.cidadaoId, registradoPorId: ator.usuarioId, procedimento: d.procedimento ?? null, observacao: d.observacao ?? null,
      situacao: ag ? "AGENDADO" : "SOLICITADO", agendamentoData: ag?.data ?? null, agendamentoHora: ag?.hora ?? null,
    }).returning();
    await historico(tx, ator, s.id, "SOLICITADO", d.observacao);
    if (ag) await historico(tx, ator, s.id, "AGENDADO", `${ag.data.split("-").reverse().join("/")} ${ag.hora}`);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "recepcao_solicitacao", entidadeId: s.id, acao: "CRIACAO", depois: { fila: fila.nome, situacao: s.situacao } });
    return s;
  });
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Transicao = { de: Situacao[]; para: Situacao; descricao: string; campos?: Partial<typeof recepcaoSolicitacao.$inferInsert>; obs?: string | null; depois?: (tx: Tx, s: typeof recepcaoSolicitacao.$inferSelect) => Promise<void> };

/** Muda a situação de forma atômica: só acontece se a solicitação ainda estiver numa das situações de origem (dois atendentes não passam por cima um do outro). */
async function transitar(db: Db, ator: Ator, id: string, t: Transicao) {
  return db.transaction(async (tx) => {
    const [s] = await tx.update(recepcaoSolicitacao).set({ situacao: t.para, ...t.campos, atualizadoEm: agora() })
      .where(and(eq(recepcaoSolicitacao.id, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm), inArray(recepcaoSolicitacao.situacao, t.de))).returning();
    if (!s) throw new Error(`Não é possível: a solicitação não está ${t.de.map((x) => SITUACOES[x].toLowerCase()).join(" nem ")} ou não existe`);
    await historico(tx, ator, id, t.descricao, t.obs);
    await t.depois?.(tx, s);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "recepcao_solicitacao", entidadeId: id, acao: "ALTERACAO", depois: { situacao: t.para, evento: t.descricao } });
    return s;
  });
}

/** Agenda (ou reagenda) a solicitação para uma data e hora. */
export async function agendar(db: Db, ator: Ator, id: string, data: string, hora: string) {
  exigir(ator.perfil, "agenda:escrever");
  const a = validarAgendamento(data, hora);
  const [atual] = await db.select({ s: recepcaoSolicitacao.situacao }).from(recepcaoSolicitacao).where(and(eq(recepcaoSolicitacao.id, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId)));
  return transitar(db, ator, id, { de: ["SOLICITADO", "AGENDADO"], para: "AGENDADO", descricao: atual?.s === "AGENDADO" ? "ALTERADO" : "AGENDADO", campos: { agendamentoData: a.data, agendamentoHora: a.hora }, obs: `${a.data.split("-").reverse().join("/")} ${a.hora}` });
}

export async function registrarChegada(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:escrever");
  return transitar(db, ator, id, { de: ["SOLICITADO", "AGENDADO"], para: "AGUARDANDO", descricao: "CHEGADA_PACIENTE", campos: { chegadaEm: agora(), chamadaEm: null, chamadaLocal: null } });
}

/** Volta a AGENDADO (se tinha agendamento) ou SOLICITADO. */
export async function cancelarChegada(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:escrever");
  const [s] = await db.select({ d: recepcaoSolicitacao.agendamentoData }).from(recepcaoSolicitacao).where(and(eq(recepcaoSolicitacao.id, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId)));
  return transitar(db, ator, id, { de: ["AGUARDANDO"], para: s?.d ? "AGENDADO" : "SOLICITADO", descricao: "CHEGADA_CANCELADA", campos: { chegadaEm: null, chamadaEm: null, chamadaLocal: null } });
}

/** Chama o paciente que está aguardando (aparece no painel de chamado). */
export async function chamar(db: Db, ator: Ator, id: string, localEntrada: string) {
  exigir(ator.perfil, "fila:chamar");
  const local = z.string().trim().min(1, "Informe o local (sala/guichê)").max(30).parse(localEntrada);
  return transitar(db, ator, id, { de: ["AGUARDANDO"], para: "AGUARDANDO", descricao: "CHAMADO", campos: { chamadaEm: agora(), chamadaLocal: local }, obs: local });
}

/**
 * Conclui o atendimento. Com procedimento na solicitação, gera a produção ambulatorial (origem RECEPCAO, uma vez só) em nome do profissional
 * executor: um profissional ativo da unidade (padrão: quem registra).
 */
export async function concluir(db: Db, ator: Ator, id: string, executorId?: string) {
  exigir(ator.perfil, "agenda:escrever");
  const executor = executorId || ator.usuarioId;
  if (executorId && !z.uuid().safeParse(executorId).success) throw new Error("Profissional executor inválido");
  return transitar(db, ator, id, { de: ["SOLICITADO", "AGENDADO", "AGUARDANDO"], para: "ATENDIDO", descricao: "REALIZADO", campos: { saidaEm: agora() },
    depois: async (tx, s) => {
      if (!s.procedimento) return;
      const [prof] = await tx.select({ id: usuario.id, cns: usuario.cns, cbo: usuario.cbo }).from(usuario)
        .innerJoin(acesso, and(eq(acesso.usuarioId, usuario.id), eq(acesso.estabelecimentoId, ator.estabelecimentoId), isNull(acesso.excluidoEm)))
        .where(and(eq(usuario.id, executor), eq(usuario.ativo, true), isNull(usuario.excluidoEm))).limit(1);
      if (!prof) throw new Error("O profissional executor precisa estar ativo e ter acesso à unidade");
      const agoraBr = agora();
      await registrarProducao(tx as unknown as Db, [{
        chave: `RECEPCAO:${s.id}`, estabelecimentoId: s.estabelecimentoId, cidadaoId: s.cidadaoId, profissionalId: prof.id, cnsProfissional: prof.cns, cbo: prof.cbo,
        data: dataBrasilia(agoraBr), procedimento: s.procedimento, origem: "RECEPCAO", competenciaApresentacao: competenciaDe(agoraBr),
      }]);
    } });
}

/** Profissionais ativos da unidade (para escolher o executor do procedimento). */
export async function executoresDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "agenda:ler");
  return db.selectDistinct({ id: usuario.id, nome: usuario.nome }).from(acesso).innerJoin(usuario, eq(usuario.id, acesso.usuarioId))
    .where(and(eq(acesso.estabelecimentoId, ator.estabelecimentoId), isNull(acesso.excluidoEm), isNull(usuario.excluidoEm), eq(usuario.ativo, true))).orderBy(asc(usuario.nome));
}

export async function registrarEvasao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:escrever");
  return transitar(db, ator, id, { de: ["AGUARDANDO"], para: "ENCERRADO", descricao: "PACIENTE_EVADIDO", campos: { saidaEm: agora() } });
}

export async function encerrar(db: Db, ator: Ator, id: string, motivoEntrada: string) {
  exigir(ator.perfil, "agenda:escrever");
  const motivo = z.string().trim().min(3, "Informe o motivo do encerramento").max(500).parse(motivoEntrada);
  return transitar(db, ator, id, { de: ABERTAS, para: "ENCERRADO", descricao: "ENCERRADO", campos: { saidaEm: agora() }, obs: motivo });
}

/** Exclusão lógica; só enquanto não foi atendida. */
export async function excluirSolicitacao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:escrever");
  const [s] = await db.update(recepcaoSolicitacao).set({ excluidoEm: agora(), atualizadoEm: agora() })
    .where(and(eq(recepcaoSolicitacao.id, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm), inArray(recepcaoSolicitacao.situacao, ["SOLICITADO", "AGENDADO"]))).returning({ id: recepcaoSolicitacao.id });
  if (!s) throw new Error("Só é possível excluir solicitação ainda solicitada ou agendada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "recepcao_solicitacao", entidadeId: id, acao: "EXCLUSAO" });
}

export async function anotar(db: Db, ator: Ator, id: string, textoEntrada: string) {
  exigir(ator.perfil, "agenda:escrever");
  const texto = z.string().trim().min(1, "Escreva a observação").max(4000, "A observação aceita até 4000 caracteres").parse(textoEntrada);
  const [s] = await db.select({ id: recepcaoSolicitacao.id }).from(recepcaoSolicitacao).where(and(eq(recepcaoSolicitacao.id, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm)));
  if (!s) throw new Error("Solicitação não encontrada");
  await historico(db, ator, id, "OBSERVACAO", texto);
}

// ---------- Consultas ----------

export type FiltroRecepcao = { de?: string; ate?: string; por?: "solicitacao" | "agendamento"; tipo?: string; filaId?: string; situacao?: string; cidadaoId?: string; pagina?: number; porPagina?: number };

/** Lista da unidade no período (por data de solicitação ou de agendamento), com resumo por situação e paginação opcional. */
export async function listarSolicitacoes(db: Db, ator: Ator, f: FiltroRecepcao = {}) {
  exigir(ator.perfil, "agenda:ler");
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const h = hoje();
  const de = f.de && re.test(f.de) ? f.de : h, ate = f.ate && re.test(f.ate) ? f.ate : h;
  if (de > ate) throw new Error("A data inicial não pode ser maior que a final");
  if ((Date.parse(ate) - Date.parse(de)) / 86400000 > 366) throw new Error("Período máximo de 1 ano");
  const porAg = f.por === "agendamento";
  const fuso = fusoPadrao();
  const dia = porAg ? sql<string>`${recepcaoSolicitacao.agendamentoData}` : sql<string>`(${recepcaoSolicitacao.solicitadoEm} at time zone ${fuso})::date`;
  const cond = and(
    eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm),
    gte(dia, de), lte(dia, ate),
    f.tipo && f.tipo in TIPOS_FILA ? eq(recepcaoFila.tipo, f.tipo) : undefined,
    f.filaId && z.uuid().safeParse(f.filaId).success ? eq(recepcaoSolicitacao.filaId, f.filaId) : undefined,
    f.situacao && f.situacao in SITUACOES ? eq(recepcaoSolicitacao.situacao, f.situacao) : undefined,
    f.cidadaoId && z.uuid().safeParse(f.cidadaoId).success ? eq(recepcaoSolicitacao.cidadaoId, f.cidadaoId) : undefined,
  );
  const pagina = f.pagina ? Math.max(1, Math.trunc(f.pagina)) : 1;
  const porPagina = f.porPagina ? Math.min(200, Math.max(1, Math.trunc(f.porPagina))) : 500;
  const itensRaw = await db.select({
    s: recepcaoSolicitacao, fila: recepcaoFila.nome, tipo: recepcaoFila.tipo, cor: recepcaoFila.cor, paciente: cidadao.nome, proc: sigtapProcedimento.nome,
  }).from(recepcaoSolicitacao)
    .innerJoin(recepcaoFila, eq(recepcaoFila.id, recepcaoSolicitacao.filaId))
    .innerJoin(cidadao, eq(cidadao.id, recepcaoSolicitacao.cidadaoId))
    .leftJoin(sigtapProcedimento, eq(sigtapProcedimento.codigo, recepcaoSolicitacao.procedimento))
    .where(cond).orderBy(porAg ? asc(recepcaoSolicitacao.agendamentoData) : desc(recepcaoSolicitacao.solicitadoEm), asc(recepcaoSolicitacao.agendamentoHora))
    .limit(porPagina + 1)
    .offset((pagina - 1) * porPagina);
  const resumo = await db.select({ situacao: recepcaoSolicitacao.situacao, n: sql<number>`count(*)::int` }).from(recepcaoSolicitacao)
    .innerJoin(recepcaoFila, eq(recepcaoFila.id, recepcaoSolicitacao.filaId)).where(cond).groupBy(recepcaoSolicitacao.situacao);
  const total = resumo.reduce((acc, r) => acc + r.n, 0);
  return { de, ate, truncado: itensRaw.length > porPagina, itens: itensRaw.slice(0, porPagina), resumo, total, pagina, porPagina };
}

export async function detalheSolicitacao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:ler");
  const [r] = await db.select({ s: recepcaoSolicitacao, fila: recepcaoFila.nome, paciente: cidadao.nome, pacienteId: cidadao.id, proc: sigtapProcedimento.nome })
    .from(recepcaoSolicitacao).innerJoin(recepcaoFila, eq(recepcaoFila.id, recepcaoSolicitacao.filaId)).innerJoin(cidadao, eq(cidadao.id, recepcaoSolicitacao.cidadaoId))
    .leftJoin(sigtapProcedimento, eq(sigtapProcedimento.codigo, recepcaoSolicitacao.procedimento))
    .where(and(eq(recepcaoSolicitacao.id, id), eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm)));
  if (!r) return null;
  const eventos = await db.select().from(recepcaoHistorico).where(eq(recepcaoHistorico.solicitacaoId, id)).orderBy(asc(recepcaoHistorico.criadoEm));
  return { ...r, eventos };
}

/** Últimas chamadas da unidade para o painel (só nome abreviado e local). */
export async function chamadasRecepcao(db: Db, ator: Ator, limite = 5) {
  exigir(ator.perfil, "fila:ver");
  const r = await db.select({ nome: cidadao.nome, local: recepcaoSolicitacao.chamadaLocal, fila: recepcaoFila.nome, em: recepcaoSolicitacao.chamadaEm }).from(recepcaoSolicitacao)
    .innerJoin(cidadao, eq(cidadao.id, recepcaoSolicitacao.cidadaoId)).innerJoin(recepcaoFila, eq(recepcaoFila.id, recepcaoSolicitacao.filaId))
    .where(and(eq(recepcaoSolicitacao.estabelecimentoId, ator.estabelecimentoId), isNull(recepcaoSolicitacao.excluidoEm), eq(recepcaoSolicitacao.situacao, "AGUARDANDO"), sql`${recepcaoSolicitacao.chamadaEm} is not null`))
    .orderBy(desc(recepcaoSolicitacao.chamadaEm)).limit(Math.min(Math.max(limite, 1), 10));
  return r.map((x) => { const p = x.nome.trim().split(/\s+/); return { nome: p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0], local: x.local ?? "", fila: x.fila, em: x.em }; });
}

/** Nome SIGTAP de cada código (para rotular as opções de procedimento das filas). */
export async function nomesProcedimentos(db: Db, codigos: string[]) {
  if (codigos.length === 0) return {} as Record<string, string>;
  const r = await db.select({ c: sigtapProcedimento.codigo, n: sigtapProcedimento.nome }).from(sigtapProcedimento).where(inArray(sigtapProcedimento.codigo, [...new Set(codigos)]));
  return Object.fromEntries(r.map((x) => [x.c, x.n]));
}
