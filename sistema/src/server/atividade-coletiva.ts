import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acesso, atividadeColetiva, atividadeColetivaParticipante, auditLog, cidadao, producaoAmbulatorial, sigtapProcedimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { competenciaDe, registrarProducao } from "./producao";
import { exigir } from "./rbac";

export const AGRAVOS = { DST_AIDS: "DST/AIDS", DIABETES: "Diabetes", HIPERTENSAO: "Hipertensão", HANSENIASE: "Hanseníase", TUBERCULOSE: "Tuberculose" } as const;
const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
const numOpc = (max: number) => z.preprocess((v) => (typeof v === "string" ? (v.trim() === "" ? undefined : Number(v.replace(",", "."))) : v), z.number().positive().max(max).optional());
export const atividadeSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  procedimento: z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos"),
  profissionalId: z.uuid("Escolha o profissional responsável"),
  profissionaisApoio: z.array(z.uuid()).max(20).default([]),
  quantidade: z.coerce.number().int("Quantidade inválida").min(1, "Informe a quantidade").max(100000),
  cbo: z.preprocess(vazio, z.string().trim().regex(/^\d{6}$/, "CBO tem 6 dígitos").optional()),
  faixaIdade: z.preprocess(vazio, z.string().trim().max(40).optional()),
  agravos: z.array(z.enum(["DST_AIDS", "DIABETES", "HIPERTENSAO", "HANSENIASE", "TUBERCULOSE"])).default([]),
  observacao: z.preprocess(vazio, z.string().trim().max(500).optional()),
  publicoAlvo: z.array(z.coerce.number().int().min(1, "Público-alvo inválido").max(17, "Público-alvo inválido")).max(17).default([]).transform((v) => [...new Set(v)].sort((a, b) => a - b)),
  pse: z.object({ setor: z.enum(["EDUCACAO", "SAUDE"]).optional(), inep: z.preprocess(vazio, z.string().trim().regex(/^\d{8}$/, "INEP tem 8 dígitos").optional()), turno: z.number().int().min(1).max(3).optional(), horaInicio: z.string().regex(/^\d{2}:\d{2}$/).optional(), horaFim: z.string().regex(/^\d{2}:\d{2}$/).optional(), avaliacoesAlteradas: z.number().int().min(0).optional(), marcadores: z.array(z.string().regex(/^[a-z0-9_]{2,60}$/)).max(80).default([]) }).optional(),
});
export const participanteSchema = z.object({ cidadaoId: z.uuid("Escolha o paciente"), pesoKg: numOpc(500), alturaCm: numOpc(260), avaliacaoAlterada: z.boolean().default(false), cessouFumo: z.boolean().default(false), abandonouGrupo: z.boolean().default(false), sessao: z.preprocess(vazio, z.string().trim().max(20).optional()) });

const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

/** Registra uma atividade coletiva. Só na unidade do operador, data não futura, procedimento SIGTAP existente e profissionais de apoio válidos. */
export async function registrarAtividade(db: Db, ator: Ator, entrada: z.input<typeof atividadeSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = atividadeSchema.parse(entrada);
  if (d.data > hoje()) throw new Error("A data da atividade não pode ser futura");
  const [p] = await db.select({ codigo: sigtapProcedimento.codigo }).from(sigtapProcedimento).where(eq(sigtapProcedimento.codigo, d.procedimento));
  if (!p) throw new Error("Procedimento não encontrado no SIGTAP");
  const equipe = [...new Set([d.profissionalId, ...d.profissionaisApoio])];
  const achados = await db.select({ id: usuario.id }).from(usuario).where(inArray(usuario.id, equipe));
  if (achados.length !== equipe.length) throw new Error("Profissional não encontrado");
  const apoio = d.profissionaisApoio.filter((x) => x !== d.profissionalId);
  const a = await db.transaction(async (tx) => {
      const [a] = await tx.insert(atividadeColetiva).values({ ...d, profissionaisApoio: apoio, cbo: d.cbo ?? null, faixaIdade: d.faixaIdade ?? null, observacao: d.observacao ?? null, pse: d.pse ?? null, competencia: d.data.slice(0, 7).replace("-", ""), estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
    // Atividade coletiva é produção do responsável: quantidade, CBO e CNS dele. O instrumento (BPA ou e-SUS) sai do financiamento SIGTAP do procedimento.
    const [resp] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, d.profissionalId));
    await registrarProducao(tx as unknown as Db, [{ chave: `COLETIVA:${a.id}`, estabelecimentoId: ator.estabelecimentoId, cidadaoId: null, profissionalId: d.profissionalId, cnsProfissional: resp?.cns ?? null,
      cbo: d.cbo ?? resp?.cbo ?? null, data: a.data, procedimento: a.procedimento, quantidade: a.quantidade, origem: "COLETIVA", competenciaApresentacao: competenciaDe(new Date()) }]);
    return a;
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atividade_coletiva", entidadeId: a.id, acao: "INCLUSAO", depois: { procedimento: a.procedimento, data: a.data, quantidade: a.quantidade } });
  return a;
}

async function daUnidade(db: Db, ator: Ator, id: string) {
  const [a] = await db.select().from(atividadeColetiva).where(and(eq(atividadeColetiva.id, z.uuid().parse(id)), eq(atividadeColetiva.estabelecimentoId, ator.estabelecimentoId), isNull(atividadeColetiva.excluidoEm)));
  if (!a) throw new Error("Atividade não encontrada");
  return a;
}

export async function adicionarParticipante(db: Db, ator: Ator, atividadeId: string, entrada: z.input<typeof participanteSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const a = await daUnidade(db, ator, atividadeId);
  const d = participanteSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  const jaTem = await db.select({ id: atividadeColetivaParticipante.id }).from(atividadeColetivaParticipante).where(and(eq(atividadeColetivaParticipante.atividadeId, a.id), eq(atividadeColetivaParticipante.cidadaoId, d.cidadaoId), isNull(atividadeColetivaParticipante.excluidoEm)));
  if (jaTem.length) throw new Error("Paciente já está na atividade");
  const [x] = await db.insert(atividadeColetivaParticipante).values({ atividadeId: a.id, cidadaoId: d.cidadaoId, pesoKg: d.pesoKg?.toFixed(2) ?? null, alturaCm: d.alturaCm?.toFixed(1) ?? null, avaliacaoAlterada: d.avaliacaoAlterada, cessouFumo: d.cessouFumo, abandonouGrupo: d.abandonouGrupo, sessao: d.sessao ?? null }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atividade_coletiva", entidadeId: a.id, acao: "INCLUSAO", depois: { participante: d.cidadaoId } });
  return x;
}

export async function removerParticipante(db: Db, ator: Ator, atividadeId: string, participanteId: string) {
  exigir(ator.perfil, "prontuario:escrever");
  const a = await daUnidade(db, ator, atividadeId);
  const r = await db.update(atividadeColetivaParticipante).set({ excluidoEm: new Date() }).where(and(eq(atividadeColetivaParticipante.id, z.uuid().parse(participanteId)), eq(atividadeColetivaParticipante.atividadeId, a.id), isNull(atividadeColetivaParticipante.excluidoEm))).returning({ id: atividadeColetivaParticipante.id });
  if (!r.length) throw new Error("Participante não encontrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atividade_coletiva", entidadeId: a.id, acao: "EXCLUSAO", antes: { participante: r[0].id } });
}

export async function excluirAtividade(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:escrever");
  const a = await daUnidade(db, ator, id);
  await db.transaction(async (tx) => {
    const [p] = await tx.select({ id: producaoAmbulatorial.id, lote: producaoAmbulatorial.loteId }).from(producaoAmbulatorial).where(and(eq(producaoAmbulatorial.chave, `COLETIVA:${a.id}`), isNull(producaoAmbulatorial.excluidoEm)));
    if (p?.lote) throw new Error("A produção desta atividade já foi enviada em lote; não é possível excluí-la");
    if (p) await tx.update(producaoAmbulatorial).set({ excluidoEm: new Date(), atualizadoEm: new Date() }).where(eq(producaoAmbulatorial.id, p.id));
    await tx.update(atividadeColetiva).set({ excluidoEm: new Date() }).where(eq(atividadeColetiva.id, a.id));
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atividade_coletiva", entidadeId: a.id, acao: "EXCLUSAO", antes: { procedimento: a.procedimento, data: a.data, quantidade: a.quantidade } });
}

export type FiltroAtividade = { de?: string; ate?: string; procedimento?: string; profissionalId?: string };
/** Atividades da unidade no período (padrão: mês corrente), com o nome do procedimento, do responsável e o total de participantes nominais. Resumo por procedimento no fim. */
export async function listarAtividades(db: Db, ator: Ator, f: FiltroAtividade = {}) {
  exigir(ator.perfil, "prontuario:ler");
  const ate = f.ate && /^\d{4}-\d{2}-\d{2}$/.test(f.ate) ? f.ate : hoje();
  const de = f.de && /^\d{4}-\d{2}-\d{2}$/.test(f.de) ? f.de : `${ate.slice(0, 8)}01`;
  const cond = [eq(atividadeColetiva.estabelecimentoId, ator.estabelecimentoId), isNull(atividadeColetiva.excluidoEm), gte(atividadeColetiva.data, de), lte(atividadeColetiva.data, ate)];
  if (f.procedimento && /^\d{10}$/.test(f.procedimento)) cond.push(eq(atividadeColetiva.procedimento, f.procedimento));
  if (f.profissionalId && z.uuid().safeParse(f.profissionalId).success) cond.push(eq(atividadeColetiva.profissionalId, f.profissionalId));
  const itens = await db.select({ a: atividadeColetiva, proc: sigtapProcedimento.nome, profissional: usuario.nome }).from(atividadeColetiva)
    .leftJoin(sigtapProcedimento, eq(sigtapProcedimento.codigo, atividadeColetiva.procedimento)).innerJoin(usuario, eq(usuario.id, atividadeColetiva.profissionalId))
    .where(and(...cond)).orderBy(desc(atividadeColetiva.data), desc(atividadeColetiva.criadoEm)).limit(500);
  const nomin = itens.length ? await db.select({ id: atividadeColetivaParticipante.atividadeId, n: sql<number>`count(*)::int` }).from(atividadeColetivaParticipante).where(and(inArray(atividadeColetivaParticipante.atividadeId, itens.map((x) => x.a.id)), isNull(atividadeColetivaParticipante.excluidoEm))).groupBy(atividadeColetivaParticipante.atividadeId) : [];
  const porId = new Map(nomin.map((x) => [x.id, x.n]));
  const resumo = new Map<string, { procedimento: string; nome: string; acoes: number; quantidade: number }>();
  for (const x of itens) { const r = resumo.get(x.a.procedimento) ?? { procedimento: x.a.procedimento, nome: x.proc ?? "", acoes: 0, quantidade: 0 }; r.acoes++; r.quantidade += x.a.quantidade; resumo.set(x.a.procedimento, r); }
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atividade_coletiva", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return { de, ate, itens: itens.map((x) => ({ ...x, nominais: porId.get(x.a.id) ?? 0 })), resumo: [...resumo.values()].sort((a, b) => b.quantidade - a.quantidade), truncado: itens.length === 500 };
}

export async function detalheAtividade(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:ler");
  const a = await daUnidade(db, ator, id);
  const [proc] = await db.select({ nome: sigtapProcedimento.nome }).from(sigtapProcedimento).where(eq(sigtapProcedimento.codigo, a.procedimento));
  const [resp] = await db.select({ nome: usuario.nome }).from(usuario).where(eq(usuario.id, a.profissionalId));
  const apoio = a.profissionaisApoio.length ? await db.select({ id: usuario.id, nome: usuario.nome }).from(usuario).where(inArray(usuario.id, a.profissionaisApoio)) : [];
  const participantes = await db.select({ p: atividadeColetivaParticipante, nome: cidadao.nome, nascimento: cidadao.nascimento, cns: cidadao.cns }).from(atividadeColetivaParticipante).innerJoin(cidadao, eq(cidadao.id, atividadeColetivaParticipante.cidadaoId))
    .where(and(eq(atividadeColetivaParticipante.atividadeId, a.id), isNull(atividadeColetivaParticipante.excluidoEm))).orderBy(asc(cidadao.nome));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atividade_coletiva", entidadeId: a.id, acao: "LEITURA" });
  return { a, procedimento: proc?.nome ?? "", responsavel: resp?.nome ?? "", apoio, participantes };
}

/** Profissionais com acesso à unidade (para escolher responsável e apoio). */
export async function profissionaisDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "prontuario:ler");
  const l = await db.selectDistinct({ id: usuario.id, nome: usuario.nome, cbo: usuario.cbo }).from(acesso).innerJoin(usuario, eq(usuario.id, acesso.usuarioId))
    .where(and(eq(acesso.estabelecimentoId, ator.estabelecimentoId), isNull(acesso.excluidoEm), isNull(usuario.excluidoEm))).orderBy(asc(usuario.nome));
  return l;
}

/** Procedimentos coletivos mais usados no SIGSS, para sugestão no formulário (nome vem do SIGTAP). */
export const PROCEDIMENTOS_COLETIVOS_COMUNS = ["0101010010", "0101010028", "0101030010", "0101020023", "0101020031", "0102010501", "0101010095", "0102010226"];
export async function sugestoesProcedimento(db: Db) {
  return db.select({ codigo: sigtapProcedimento.codigo, nome: sigtapProcedimento.nome }).from(sigtapProcedimento).where(inArray(sigtapProcedimento.codigo, PROCEDIMENTOS_COLETIVOS_COMUNS)).orderBy(asc(sigtapProcedimento.codigo));
}
