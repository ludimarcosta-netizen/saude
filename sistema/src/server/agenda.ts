import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendaHorario, agendamento, auditLog, cidadao, cotaAgenda, estabelecimento, gradeSemanalAgenda, triagem, usuario } from "@/db/schema";
import { formatarDataNoFuso, fusoPadrao, inicioDoDiaNoFuso, instanteNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const gerarSchema = z.object({
  profissionalId: z.uuid(),
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFim: z.string().regex(/^\d{2}:\d{2}$/),
  duracaoMin: z.coerce.number().int().min(5).max(240),
  atividade: z.string().trim().min(1).default("CONSULTA"),
  especializada: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false),
  odonto: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false),
});

/** Gera horários de um dia (fuso de Brasília, UTC-3). Idempotente: repetições são ignoradas pelo índice único. */
export async function gerarHorarios(db: Db, ator: Ator, entrada: z.input<typeof gerarSchema>): Promise<number> {
  exigir(ator.perfil, "agenda:escrever");
  const d = gerarSchema.parse(entrada);
  const toMs = (h: string) => instanteNoFuso(d.dia, h).getTime();
  const ini = toMs(d.horaInicio), fim = toMs(d.horaFim);
  if (!(fim > ini)) throw new Error("Hora final deve ser após a inicial");
  const [prof] = await db.select({ id: usuario.id }).from(usuario).where(eq(usuario.id, d.profissionalId));
  if (!prof) throw new Error("Profissional inexistente");
  const linhas = [];
  for (let t = ini; t + d.duracaoMin * 60000 <= fim; t += d.duracaoMin * 60000) {
    linhas.push({ estabelecimentoId: ator.estabelecimentoId, profissionalId: d.profissionalId, inicio: new Date(t), duracaoMin: d.duracaoMin, atividade: d.atividade, especializada: d.especializada, odonto: d.odonto });
  }
  if (linhas.length === 0) return 0;
  const ins = await db.insert(agendaHorario).values(linhas).onConflictDoNothing().returning({ id: agendaHorario.id });
  return ins.length;
}

export async function listarDia(db: Db, ator: Ator, dia: string, profissionalId?: string, opcoes?: { odonto?: boolean }) {
  exigir(ator.perfil, "agenda:ler");
  const ini = inicioDoDiaNoFuso(dia), fim = new Date(ini.getTime() + 86400000);
  const horarios = await db.select({ h: agendaHorario, profissional: usuario.nome }).from(agendaHorario)
    .innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId))
    .where(and(
      eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId),
      gte(agendaHorario.inicio, ini),
      lt(agendaHorario.inicio, fim),
      isNull(agendaHorario.excluidoEm),
      profissionalId ? eq(agendaHorario.profissionalId, profissionalId) : undefined,
      opcoes?.odonto !== undefined ? eq(agendaHorario.odonto, opcoes.odonto) : undefined,
    ))
    .orderBy(asc(agendaHorario.inicio));
  const ids = horarios.map((x) => x.h.id);
  const ags = ids.length
    ? await db.select({ a: agendamento, nome: cidadao.nome, nascimento: cidadao.nascimento, sexo: cidadao.sexo }).from(agendamento).innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId))
        .where(and(inArray(agendamento.horarioId, ids), inArray(agendamento.status, ["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU"])))
    : [];
  // "Preparado" no SIGSS = o paciente já passou pela triagem/preparo de enfermagem no dia
  const preparados = ags.length ? new Set((await db.select({ c: triagem.cidadaoId }).from(triagem).where(and(inArray(triagem.cidadaoId, ags.map((x) => x.a.cidadaoId)), eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm)))).map((x) => x.c)) : new Set<string>();
  const comPreparo = ags.map((x) => ({ ...x, preparado: preparados.has(x.a.cidadaoId) }));
  const porHorario = new Map(comPreparo.filter((x) => !x.a.encaixe).map((x) => [x.a.horarioId, x]));
  return horarios.map((x) => ({ ...x, agendamento: porHorario.get(x.h.id) ?? null, encaixes: comPreparo.filter((e) => e.a.encaixe && e.a.horarioId === x.h.id) }));
}

export const agendarSchema = z.object({
  horarioId: z.uuid(), cidadaoId: z.uuid(),
  urgencia: z.boolean().default(false), demandaImediata: z.boolean().default(false), encaixe: z.boolean().default(false),
  observacao: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(300, "Observação: até 300 caracteres").optional()),
});
export const motivoSchema = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().min(3, "Motivo: ao menos 3 caracteres").max(120, "Motivo: até 120 caracteres").optional());

/** Agenda um paciente no horário. Encaixe (SIGSS: "excedeu a vaga") só vale em horário já ocupado; horário livre agenda-se normalmente. */
export async function agendar(db: Db, ator: Ator, entrada: z.input<typeof agendarSchema>) {
  exigir(ator.perfil, "agenda:escrever");
  const { horarioId, cidadaoId, urgencia, demandaImediata, encaixe, observacao } = agendarSchema.parse(entrada);
  return db.transaction(async (tx) => {
    // a unidade pode marcar na agenda de OUTRA unidade (SIGSS unsa_origem: 1,1% dos agendamentos); a origem fica registrada e as cotas de origem e destino valem
    const [h] = await tx.select().from(agendaHorario).where(and(eq(agendaHorario.id, horarioId), isNull(agendaHorario.excluidoEm)));
    if (!h) throw new Error("Horário inexistente");
    if (h.estabelecimentoId !== ator.estabelecimentoId && h.atividade !== "CONSULTA") throw new Error("Entre unidades só se marca consulta");
    if (h.bloqueado) throw new Error(`Horário bloqueado: ${h.motivoBloqueio ?? "sem atendimento"}`);
    if (h.inicio.getTime() < Date.now()) throw new Error("Horário no passado");
    const cotas = await cotasAplicaveis(tx as unknown as Db, { destinoId: h.estabelecimentoId, origemId: ator.estabelecimentoId, profissionalId: h.profissionalId, inicio: h.inicio });
    const esgotadas = cotas.filter((c) => c.usado >= c.cota.quantidade);
    const bloqueada = esgotadas.find((c) => c.cota.bloqueia);
    if (bloqueada) throw new Error(`Cota esgotada: ${bloqueada.usado} de ${bloqueada.cota.quantidade} no período ${bloqueada.cota.inicio.split("-").reverse().join("/")} a ${bloqueada.cota.fim.split("-").reverse().join("/")}`);
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente: agendamento bloqueado"); // TR: nada para inativos
    const [ocupante] = await tx.select({ id: agendamento.id }).from(agendamento).where(and(eq(agendamento.horarioId, horarioId), eq(agendamento.encaixe, false), inArray(agendamento.status, ["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU"])));
    if (encaixe && !ocupante) throw new Error("Horário livre: agende sem marcar encaixe");
    const [repetido] = encaixe ? await tx.select({ id: agendamento.id }).from(agendamento).where(and(eq(agendamento.horarioId, horarioId), eq(agendamento.cidadaoId, cidadaoId), inArray(agendamento.status, ["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU"]))) : [];
    if (repetido) throw new Error("Paciente já agendado neste horário");
    let novo;
    try {
      // ficha (SIGSS agco_num_ficha): ordem do agendamento na agenda do profissional no dia, sem contar os cancelados
      const inicioDia = inicioDoDiaNoFuso(formatarDataNoFuso(h.inicio));
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
        .where(and(eq(agendaHorario.profissionalId, h.profissionalId), gte(agendaHorario.inicio, inicioDia), lt(agendaHorario.inicio, new Date(inicioDia.getTime() + 86400000)), ne(agendamento.status, "CANCELADO")));
      [novo] = await tx.insert(agendamento).values({ horarioId, cidadaoId, urgencia, demandaImediata, encaixe, observacao: observacao ?? null, ficha: n + 1, origemEstabelecimentoId: ator.estabelecimentoId }).returning();
    } catch {
      throw new Error("Horário já ocupado");
    }
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: novo.id, acao: "INCLUSAO", depois: novo });
    return { ...novo, avisos: esgotadas.map((c) => `Cota esgotada (${c.usado} de ${c.cota.quantidade}), mas sem bloqueio`) };
  });
}

export async function cancelarAgendamento(db: Db, ator: Ator, id: string, motivo?: string) {
  exigir(ator.perfil, "agenda:escrever");
  z.uuid().parse(id);
  const m = motivoSchema.parse(motivo);
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ a: agendamento, estab: agendaHorario.estabelecimentoId })
      .from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(and(eq(agendamento.id, id), eq(agendamento.status, "AGENDADO")));
    if (!row) throw new Error("Agendamento não encontrado ou já finalizado");
    if (ator.perfil !== "ADMIN" && row.estab !== ator.estabelecimentoId && row.a.origemEstabelecimentoId !== ator.estabelecimentoId) {
      throw new Error("Agendamento pertence a outra unidade");
    }
    const a = row.a;
    await tx.update(agendamento).set({ status: "CANCELADO", motivoCancelamento: m ?? null, atualizadoEm: new Date() }).where(eq(agendamento.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "agendamento", entidadeId: id, acao: "ALTERACAO", antes: a, depois: { ...a, status: "CANCELADO", motivoCancelamento: m ?? null } });
  });
}

export const RISCOS = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"] as const;

/** Transição do agendamento do dia. Chegou (com risco) e Faltante só valem para AGENDADO/CHEGOU; desmarcar = CANCELADO. */
export async function mudarSituacao(db: Db, ator: Ator, id: string, acao: "CHEGOU" | "FALTOU" | "DESMARCAR", risco?: (typeof RISCOS)[number], motivo?: string) {
  exigir(ator.perfil, "agenda:escrever");
  z.uuid().parse(id);
  const m = acao === "DESMARCAR" ? motivoSchema.parse(motivo) : undefined;
  const r = acao === "CHEGOU" ? z.enum(RISCOS).default("NORMAL").parse(risco) : null;
  await db.transaction(async (tx) => {
    const [x] = await tx.select({ a: agendamento }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(and(eq(agendamento.id, id), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), inArray(agendamento.status, ["AGENDADO", "CHEGOU"])));
    if (!x) throw new Error("Agendamento não encontrado ou já finalizado");
    const novo = acao === "CHEGOU" ? { status: "CHEGOU", chegouEm: new Date(), risco: r } : acao === "FALTOU" ? { status: "FALTOU" } : { status: "CANCELADO", motivoCancelamento: m ?? null };
    await tx.update(agendamento).set({ ...novo, atualizadoEm: new Date() }).where(eq(agendamento.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: id, acao: "ALTERACAO", antes: { status: x.a.status }, depois: novo });
  });
}

/** Transfere um agendamento ainda não atendido para outro horário livre da mesma unidade (transferência de agenda do SIGSS). Auditada. */
export async function transferirAgendamento(db: Db, ator: Ator, id: string, novoHorarioId: string) {
  exigir(ator.perfil, "agenda:escrever");
  z.object({ id: z.uuid(), novoHorarioId: z.uuid() }).parse({ id, novoHorarioId });
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ a: agendamento, estab: agendaHorario.estabelecimentoId })
      .from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(and(eq(agendamento.id, id), eq(agendamento.status, "AGENDADO")));
    if (!row) throw new Error("Agendamento não encontrado ou já finalizado");
    if (ator.perfil !== "ADMIN" && row.estab !== ator.estabelecimentoId) {
      throw new Error("Agendamento pertence a outra unidade");
    }
    const a = row.a;
    if (a.horarioId === novoHorarioId) throw new Error("O agendamento já está neste horário");
    const [h] = await tx.select().from(agendaHorario).where(and(eq(agendaHorario.id, novoHorarioId), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), isNull(agendaHorario.excluidoEm)));
    if (!h) throw new Error("Horário inexistente");
    if (h.bloqueado) throw new Error(`Horário bloqueado: ${h.motivoBloqueio ?? "sem atendimento"}`);
    if (h.inicio.getTime() < Date.now()) throw new Error("Horário no passado");
    try {
      await tx.update(agendamento).set({ horarioId: novoHorarioId, encaixe: false, atualizadoEm: new Date() }).where(eq(agendamento.id, id));
    } catch {
      throw new Error("Horário já ocupado");
    }
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: id, acao: "ALTERACAO", antes: { horarioId: a.horarioId }, depois: { horarioId: novoHorarioId } });
  });
}

/**
 * Dados da Ficha de Atendimento Ambulatorial (SIGSS: Imp. FAAs) dos agendamentos escolhidos, na ordem pedida: unidade, paciente, profissional e horário.
 * Só a unidade do ator; ignora ids que não pertencem a ela. Leitura auditada.
 */
export async function faasParaImpressao(db: Db, ator: Ator, ids: string[]) {
  exigir(ator.perfil, "prontuario:ler");
  const lista = z.array(z.uuid()).min(1, "Nenhum registro selecionado").max(100, "Selecione no máximo 100 fichas").parse(ids);
  const linhas = await db.select({ id: agendamento.id, inicio: agendaHorario.inicio, paciente: cidadao.nome, nascimento: cidadao.nascimento, sexo: cidadao.sexo, cpf: cidadao.cpf, cns: cidadao.cns,
      logradouro: cidadao.logradouro, numeroEnd: cidadao.numero, bairro: cidadao.bairro, profissional: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId)).innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId))
    .innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId)).innerJoin(estabelecimento, eq(estabelecimento.id, agendaHorario.estabelecimentoId))
    .where(and(inArray(agendamento.id, lista), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId)));
  if (linhas.length === 0) throw new Error("Agendamento não encontrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: linhas[0].id, acao: "LEITURA", depois: { faas: linhas.length } });
  const ordem = new Map(lista.map((x, i) => [x, i]));
  return linhas.sort((a, b) => (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0));
}

export const MODELOS_MDC = { "1": "Modelo 1 (com assinatura)", "2": "Modelo 2 (sem assinatura)", "3": "Modelo 3 (com endereço)", branco: "Em branco" } as const;
export type ModeloMdc = keyof typeof MODELOS_MDC;
const mdcSchema = z.object({
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"), prof: z.uuid("Escolha o profissional"), modelo: z.enum(["1", "2", "3", "branco"]),
  de: z.string().regex(/^\d{2}:\d{2}$/).default("00:00"), ate: z.string().regex(/^\d{2}:\d{2}$/).default("23:59"),
});
/**
 * MDC (SIGSS: botão MDC da agenda): lista impressa dos horários do profissional no dia, dentro da janela de horário.
 * Modelo 1 com coluna de assinatura, 2 sem, 3 com endereço do paciente e "branco" só com os horários (sem dados de pacientes).
 */
export async function mapaDiarioConsultas(db: Db, ator: Ator, entrada: z.input<typeof mdcSchema>) {
  exigir(ator.perfil, "agenda:ler");
  const d = mdcSchema.parse(entrada);
  const hm = (x: Date) => x.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const dia = (await listarDia(db, ator, d.dia, d.prof)).filter((x) => hm(x.h.inicio) >= d.de && hm(x.h.inicio) <= d.ate);
  const [p] = await db.select({ nome: usuario.nome, cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, d.prof));
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  if (!p) throw new Error("Profissional não encontrado");
  const comPaciente = d.modelo !== "branco";
  const ids = comPaciente ? dia.flatMap((x) => (x.agendamento && x.agendamento.a.status !== "CANCELADO" ? [x.agendamento.a.cidadaoId] : [])) : [];
  const pacientes = ids.length ? await db.select({ id: cidadao.id, nome: cidadao.nome, nascimento: cidadao.nascimento, cns: cidadao.cns, logradouro: cidadao.logradouro, numero: cidadao.numero, bairro: cidadao.bairro }).from(cidadao).where(inArray(cidadao.id, ids)) : [];
  const porId = new Map(pacientes.map((x) => [x.id, x]));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: d.prof, acao: "LEITURA", depois: { mdc: d.modelo, dia: d.dia } });
  const linhas = dia.map((x) => {
    const c = comPaciente && x.agendamento ? porId.get(x.agendamento.a.cidadaoId) : undefined;
    return { hora: hm(x.h.inicio), paciente: c ? { nome: c.nome, nascimento: c.nascimento, cns: c.cns, endereco: [c.logradouro, c.numero, c.bairro].filter(Boolean).join(", ") } : null };
  });
  return { modelo: d.modelo, dia: d.dia, profissional: p, unidade: u, linhas };
}

export const vagasSchema = z.object({
  de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  estabelecimentoId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  cbo: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().regex(/^\d{6}$/, "CBO tem 6 dígitos").optional()),
  profissionalId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  somenteComVagas: z.boolean().default(false),
}).refine((v) => v.de <= v.ate, { message: "A data inicial não pode ser depois da final", path: ["ate"] })
  .refine((v) => (Date.parse(v.ate) - Date.parse(v.de)) / 86400000 <= 92, { message: "Período de no máximo 92 dias", path: ["ate"] });

/**
 * Agenda Integrada (SIGSS): vagas de consulta de todas as unidades, por profissional e dia (total, ocupadas e livres), com filtro de unidade, CBO e profissional.
 * Só contagens, sem dado de paciente: qualquer perfil com leitura de agenda vê as vagas de outras unidades, como no SIGSS (serve à regulação e ao encaminhamento).
 * Vaga ocupada = horário com agendamento regular ativo; horário no passado não conta como vaga livre.
 */
export async function vagasIntegradas(db: Db, ator: Ator, entrada: z.input<typeof vagasSchema>) {
  exigir(ator.perfil, "agenda:ler");
  const f = vagasSchema.parse(entrada);
  const ini = inicioDoDiaNoFuso(f.de), fim = new Date(inicioDoDiaNoFuso(f.ate).getTime() + 86400000);
  const agora = new Date();
  const fuso = fusoPadrao();
  const fusoSeguro = /^[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)*$/.test(fuso) ? fuso : "America/Sao_Paulo";
  const dia = sql<string>`to_char(${agendaHorario.inicio} at time zone ${sql.raw(`'${fusoSeguro}'`)}, 'YYYY-MM-DD')`;
  const ocupado = sql`exists (select 1 from agendamento a where a.horario_id = ${agendaHorario.id} and not a.encaixe and a.status in ('AGENDADO','CHEGOU','CONSULTADO','FALTOU'))`;
  const linhas = await db.select({
    estabelecimentoId: estabelecimento.id, unidade: estabelecimento.nome, profissionalId: usuario.id, profissional: usuario.nome, cbo: usuario.cbo, dia,
    total: sql<number>`count(*)::int`,
    livres: sql<number>`count(*) filter (where not ${ocupado} and ${agendaHorario.inicio} > ${agora})::int`,
    ocupadas: sql<number>`count(*) filter (where ${ocupado})::int`,
  }).from(agendaHorario)
    .innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId)).innerJoin(estabelecimento, eq(estabelecimento.id, agendaHorario.estabelecimentoId))
    .where(and(isNull(agendaHorario.excluidoEm), eq(agendaHorario.bloqueado, false), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), eq(agendaHorario.atividade, "CONSULTA"),
      f.estabelecimentoId ? eq(agendaHorario.estabelecimentoId, f.estabelecimentoId) : undefined, f.cbo ? eq(usuario.cbo, f.cbo) : undefined, f.profissionalId ? eq(usuario.id, f.profissionalId) : undefined))
    .groupBy(estabelecimento.id, estabelecimento.nome, usuario.id, usuario.nome, usuario.cbo, dia)
    .having(f.somenteComVagas ? sql`count(*) filter (where not ${ocupado} and ${agendaHorario.inicio} > ${agora}) > 0` : undefined)
    .orderBy(asc(dia), asc(estabelecimento.nome), asc(usuario.nome)).limit(1000);
  return linhas;
}

/** Dia (AAAA-MM-DD, Brasília) do agendamento com o "número da consulta" (SIGSS: busca por Número da Consulta), só na unidade do usuário; nulo se não existir. */
export async function diaDoAgendamentoPorNumero(db: Db, ator: Ator, numero: number): Promise<string | null> {
  exigir(ator.perfil, "agenda:ler");
  const [r] = await db.select({ inicio: agendaHorario.inicio }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
    .where(and(eq(agendamento.numero, numero), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), isNull(agendamento.excluidoEm)));
  return r ? formatarDataNoFuso(r.inicio) : null;
}

const hh = z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d{2}:\d{2}$/).optional());
export const bloqueioSchema = z.object({
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  profissionalId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()), // em branco: todos os profissionais da unidade
  horaInicio: hh, horaFim: hh,
  motivo: z.string().trim().min(3, "Informe o motivo do bloqueio").max(100),
});
const faixaDoDia = (d: { dia: string; horaInicio?: string; horaFim?: string }) => {
  const ini = instanteNoFuso(d.dia, d.horaInicio ?? "00:00"), fim = instanteNoFuso(d.dia, d.horaFim ?? "23:59");
  if (!(fim > ini)) throw new Error("Hora final deve ser após a inicial");
  return { ini, fim: new Date(fim.getTime() + (d.horaFim ? 0 : 60000)) };
};

/**
 * Bloqueia horários livres do dia (SIGSS: vagas zeradas com motivo: feriado, férias, recesso, reunião de equipe) de um profissional ou de toda a unidade, no dia inteiro ou numa faixa.
 * Horário com paciente marcado não é bloqueado: é contado em `ocupados` para o atendente remarcar. Bloqueado não aceita agendamento nem transferência.
 */
export async function bloquearHorarios(db: Db, ator: Ator, entrada: z.input<typeof bloqueioSchema>) {
  exigir(ator.perfil, "agenda:escrever");
  const d = bloqueioSchema.parse(entrada);
  const { ini, fim } = faixaDoDia(d);
  const base = and(eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), isNull(agendaHorario.excluidoEm), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), d.profissionalId ? eq(agendaHorario.profissionalId, d.profissionalId) : undefined);
  const livre = sql`not exists (select 1 from agendamento a where a.horario_id = ${agendaHorario.id} and a.excluido_em is null and a.status in ('AGENDADO','CHEGOU','CONSULTADO','FALTOU'))`;
  const bloqueados = await db.update(agendaHorario).set({ bloqueado: true, motivoBloqueio: d.motivo, atualizadoEm: new Date() }).where(and(base, eq(agendaHorario.bloqueado, false), livre)).returning({ id: agendaHorario.id });
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(agendaHorario).where(and(base, sql`not ${livre}`));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agenda_horario", entidadeId: ator.estabelecimentoId, acao: "ALTERACAO", depois: { bloqueio: d.motivo, dia: d.dia, profissionalId: d.profissionalId ?? "todos", horarios: bloqueados.length } });
  return { bloqueados: bloqueados.length, ocupados: n };
}

/** Libera os horários bloqueados do dia (mesmos filtros de `bloquearHorarios`, sem motivo). */
export async function liberarHorarios(db: Db, ator: Ator, entrada: Omit<z.input<typeof bloqueioSchema>, "motivo">) {
  exigir(ator.perfil, "agenda:escrever");
  const d = bloqueioSchema.omit({ motivo: true }).parse(entrada);
  const { ini, fim } = faixaDoDia(d);
  const r = await db.update(agendaHorario).set({ bloqueado: false, motivoBloqueio: null, atualizadoEm: new Date() })
    .where(and(eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), isNull(agendaHorario.excluidoEm), eq(agendaHorario.bloqueado, true), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), d.profissionalId ? eq(agendaHorario.profissionalId, d.profissionalId) : undefined)).returning({ id: agendaHorario.id });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agenda_horario", entidadeId: ator.estabelecimentoId, acao: "ALTERACAO", depois: { desbloqueio: true, dia: d.dia, horarios: r.length } });
  return { liberados: r.length };
}

// ---- Cotas de agenda (SIGSS tb_cotas_convenios) ----
const diaBr = (d: Date) => formatarDataNoFuso(d);
type CotaLinha = typeof cotaAgenda.$inferSelect;

async function usoDaCota(db: Db, c: CotaLinha): Promise<number> {
  const ini = inicioDoDiaNoFuso(c.inicio), fim = new Date(inicioDoDiaNoFuso(c.fim).getTime() + 86400000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
    .where(and(eq(agendaHorario.estabelecimentoId, c.destinoId), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), ne(agendamento.status, "CANCELADO"), isNull(agendamento.excluidoEm),
      c.profissionalId ? eq(agendaHorario.profissionalId, c.profissionalId) : undefined, c.origemId ? eq(agendamento.origemEstabelecimentoId, c.origemId) : undefined));
  return n;
}

/** Cotas ativas que valem para a marcação (destino, dia do horário, origem e profissional), com o consumo atual. */
async function cotasAplicaveis(db: Db, q: { destinoId: string; origemId: string; profissionalId: string; inicio: Date }) {
  const dia = diaBr(q.inicio);
  const cs = await db.select().from(cotaAgenda).where(and(eq(cotaAgenda.destinoId, q.destinoId), eq(cotaAgenda.ativa, true), isNull(cotaAgenda.excluidoEm), lte(cotaAgenda.inicio, dia), gte(cotaAgenda.fim, dia),
    or(isNull(cotaAgenda.origemId), eq(cotaAgenda.origemId, q.origemId)), or(isNull(cotaAgenda.profissionalId), eq(cotaAgenda.profissionalId, q.profissionalId))));
  return Promise.all(cs.map(async (cota) => ({ cota, usado: await usoDaCota(db, cota) })));
}

export const cotaSchema = z.object({
  destinoId: z.uuid(),
  origemId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  profissionalId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  inicio: z.iso.date(), fim: z.iso.date(),
  quantidade: z.coerce.number().int().min(1, "Quantidade deve ser ao menos 1").max(1_000_000),
  bloqueia: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false),
  observacao: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(200).optional()),
});

/** Cria uma cota de consultas: a origem (em branco = qualquer unidade) marca no destino, no período, até a quantidade. */
export async function criarCota(db: Db, ator: Ator, entrada: z.input<typeof cotaSchema>) {
  exigir(ator.perfil, "agenda:escrever");
  const d = cotaSchema.parse(entrada);
  if (ator.perfil !== "ADMIN" && d.destinoId !== ator.estabelecimentoId) {
    throw new Error("Sem permissão para criar cota de outra unidade");
  }
  if (d.fim < d.inicio) throw new Error("O fim do período é anterior ao início");
  const [dest] = await db.select({ id: estabelecimento.id }).from(estabelecimento).where(eq(estabelecimento.id, d.destinoId));
  if (!dest) throw new Error("Unidade de destino inexistente");
  if (d.origemId) { const [o] = await db.select({ id: estabelecimento.id }).from(estabelecimento).where(eq(estabelecimento.id, d.origemId)); if (!o) throw new Error("Unidade de origem inexistente"); }
  if (d.profissionalId) { const [p] = await db.select({ id: usuario.id }).from(usuario).where(eq(usuario.id, d.profissionalId)); if (!p) throw new Error("Profissional inexistente"); }
  const [c] = await db.insert(cotaAgenda).values({ ...d, origemId: d.origemId ?? null, profissionalId: d.profissionalId ?? null, observacao: d.observacao ?? null }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "cota_agenda", entidadeId: c.id, acao: "INCLUSAO", depois: c });
  return c;
}

/** Ativa/desativa a cota, liga/desliga o bloqueio ou muda a quantidade. */
export async function alterarCota(db: Db, ator: Ator, id: string, mudanca: { ativa?: boolean; bloqueia?: boolean; quantidade?: number }) {
  exigir(ator.perfil, "agenda:escrever");
  z.uuid().parse(id);
  const m = z.object({ ativa: z.boolean().optional(), bloqueia: z.boolean().optional(), quantidade: z.coerce.number().int().min(1).max(1_000_000).optional() }).parse(mudanca);
  if (m.ativa === undefined && m.bloqueia === undefined && m.quantidade === undefined) throw new Error("Nada a alterar");
  const [antes] = await db.select().from(cotaAgenda).where(and(eq(cotaAgenda.id, id), isNull(cotaAgenda.excluidoEm)));
  if (!antes) throw new Error("Cota não encontrada");
  if (ator.perfil !== "ADMIN" && antes.destinoId !== ator.estabelecimentoId) {
    throw new Error("Sem permissão para alterar cota de outra unidade");
  }
  const [c] = await db.update(cotaAgenda).set({ ...m, atualizadoEm: new Date() }).where(eq(cotaAgenda.id, id)).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "cota_agenda", entidadeId: id, acao: "ALTERACAO", antes, depois: c });
  return c;
}

/** Cotas com o consumo (agendamentos não cancelados no período) e o saldo; por padrão só as que ainda não terminaram. */
export async function listarCotas(db: Db, ator: Ator, opcoes: { todas?: boolean } = {}) {
  exigir(ator.perfil, "agenda:ler");
  const hoje = diaBr(new Date());
  const cs = await db.select({ c: cotaAgenda, destino: estabelecimento.nome }).from(cotaAgenda).innerJoin(estabelecimento, eq(estabelecimento.id, cotaAgenda.destinoId))
    .where(and(isNull(cotaAgenda.excluidoEm), opcoes.todas ? undefined : gte(cotaAgenda.fim, hoje))).orderBy(desc(cotaAgenda.inicio), asc(estabelecimento.nome)).limit(500);
  const nomes = new Map((await db.select({ id: estabelecimento.id, nome: estabelecimento.nome }).from(estabelecimento)).map((e) => [e.id, e.nome]));
  const profs = new Map((await db.select({ id: usuario.id, nome: usuario.nome }).from(usuario)).map((u) => [u.id, u.nome]));
  return Promise.all(cs.map(async ({ c, destino }) => { const usado = await usoDaCota(db, c); return { ...c, destino, origem: c.origemId ? nomes.get(c.origemId) ?? "—" : null, profissional: c.profissionalId ? profs.get(c.profissionalId) ?? "—" : null, usado, saldo: c.quantidade - usado }; }));
}

/** Horários livres de consulta de um profissional num dia, em qualquer unidade (para marcar entre unidades). */
export async function horariosLivres(db: Db, ator: Ator, f: { estabelecimentoId: string; profissionalId: string; dia: string }) {
  exigir(ator.perfil, "agenda:ler");
  const d = z.object({ estabelecimentoId: z.uuid(), profissionalId: z.uuid(), dia: z.iso.date() }).parse(f);
  const ini = inicioDoDiaNoFuso(d.dia);
  return db.select({ id: agendaHorario.id, inicio: agendaHorario.inicio, duracaoMin: agendaHorario.duracaoMin }).from(agendaHorario)
    .where(and(eq(agendaHorario.estabelecimentoId, d.estabelecimentoId), eq(agendaHorario.profissionalId, d.profissionalId), eq(agendaHorario.atividade, "CONSULTA"), eq(agendaHorario.bloqueado, false), isNull(agendaHorario.excluidoEm),
      gte(agendaHorario.inicio, new Date(Math.max(ini.getTime(), Date.now()))), lt(agendaHorario.inicio, new Date(ini.getTime() + 86400000)),
      sql`not exists (select 1 from agendamento a where a.horario_id = ${agendaHorario.id} and a.excluido_em is null and not a.encaixe and a.status in ('AGENDADO','CHEGOU','CONSULTADO','FALTOU'))`)).orderBy(asc(agendaHorario.inicio));
}

// ---- Grade semanal recorrente (SIGSS tb_consultas_profi_sema) ----

export const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;

const boolAgenda = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false);

export const gradeSemanalSchema = z.object({
  profissionalId: z.uuid(),
  diaSemana: z.coerce.number().int().min(0).max(6),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFim: z.string().regex(/^\d{2}:\d{2}$/),
  duracaoMin: z.coerce.number().int().min(5).max(240).default(20),
  atividade: z.string().trim().min(1).default("CONSULTA"),
  especializada: boolAgenda,
  odonto: boolAgenda,
}).refine((d) => d.horaFim > d.horaInicio, { message: "Hora final deve ser após a inicial", path: ["horaFim"] });

export async function criarGradeSemanal(db: Db, ator: Ator, entrada: z.input<typeof gradeSemanalSchema>) {
  exigir(ator.perfil, "agenda:escrever");
  const d = gradeSemanalSchema.parse(entrada);
  const [prof] = await db.select({ id: usuario.id }).from(usuario).where(eq(usuario.id, d.profissionalId));
  if (!prof) throw new Error("Profissional inexistente");
  const [g] = await db.insert(gradeSemanalAgenda).values({
    estabelecimentoId: ator.estabelecimentoId,
    profissionalId: d.profissionalId,
    diaSemana: d.diaSemana,
    horaInicio: d.horaInicio,
    horaFim: d.horaFim,
    duracaoMin: d.duracaoMin,
    atividade: d.atividade,
    especializada: d.especializada,
    odonto: d.odonto,
    ativa: true,
  }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "grade_semanal_agenda", entidadeId: g.id, acao: "INCLUSAO", depois: g });
  return g;
}

export async function listarGradesSemanais(db: Db, ator: Ator, profissionalId?: string) {
  exigir(ator.perfil, "agenda:ler");
  return db.select({ g: gradeSemanalAgenda, profissional: usuario.nome })
    .from(gradeSemanalAgenda)
    .innerJoin(usuario, eq(usuario.id, gradeSemanalAgenda.profissionalId))
    .where(and(
      eq(gradeSemanalAgenda.estabelecimentoId, ator.estabelecimentoId),
      eq(gradeSemanalAgenda.ativa, true),
      isNull(gradeSemanalAgenda.excluidoEm),
      profissionalId ? eq(gradeSemanalAgenda.profissionalId, profissionalId) : undefined,
    ))
    .orderBy(asc(gradeSemanalAgenda.diaSemana), asc(gradeSemanalAgenda.horaInicio));
}

export async function desativarGradeSemanal(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:escrever");
  z.uuid().parse(id);
  const [g] = await db.update(gradeSemanalAgenda)
    .set({ ativa: false, atualizadoEm: new Date() })
    .where(and(eq(gradeSemanalAgenda.id, id), eq(gradeSemanalAgenda.estabelecimentoId, ator.estabelecimentoId), eq(gradeSemanalAgenda.ativa, true), isNull(gradeSemanalAgenda.excluidoEm)))
    .returning();
  if (!g) throw new Error("Grade semanal não encontrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "grade_semanal_agenda", entidadeId: id, acao: "ALTERACAO", antes: { ativa: true }, depois: { ativa: false } });
  return g;
}

/** Gera em lote os horários no período [de, ate] (até 92 dias) aplicando as grades semanais ativas da unidade. */
export async function gerarHorariosDaGrade(db: Db, ator: Ator, entrada: { de: string; ate: string; profissionalId?: string }) {
  exigir(ator.perfil, "agenda:escrever");
  const d = z.object({
    de: z.iso.date(),
    ate: z.iso.date(),
    profissionalId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  }).refine((v) => v.ate >= v.de, { message: "Data final anterior à inicial", path: ["ate"] })
    .refine((v) => (Date.parse(v.ate) - Date.parse(v.de)) / 86400000 <= 92, { message: "Período máximo de 92 dias", path: ["ate"] })
    .parse(entrada);
  const grades = await listarGradesSemanais(db, ator, d.profissionalId);
  let criados = 0;
  let diasProcessados = 0;
  let gradesAplicadas = 0;
  for (let t = Date.parse(`${d.de}T12:00:00Z`), end = Date.parse(`${d.ate}T12:00:00Z`); t <= end; t += 86400000) {
    const dt = new Date(t);
    const dia = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay();
    const doDia = grades.filter((x) => x.g.diaSemana === dow);
    diasProcessados++;
    for (const { g } of doDia) {
      gradesAplicadas++;
      criados += await gerarHorarios(db, ator, {
        profissionalId: g.profissionalId,
        dia,
        horaInicio: g.horaInicio,
        horaFim: g.horaFim,
        duracaoMin: g.duracaoMin,
        atividade: g.atividade,
        especializada: g.especializada,
        odonto: g.odonto,
      });
    }
  }
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "agenda_horario", entidadeId: ator.estabelecimentoId, acao: "INCLUSAO", depois: { de: d.de, ate: d.ate, criados, gradesAplicadas } });
  return { criados, diasProcessados, gradesAplicadas };
}
