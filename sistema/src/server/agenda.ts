import { and, asc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendaHorario, agendamento, auditLog, cidadao, estabelecimento, triagem, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const gerarSchema = z.object({
  profissionalId: z.uuid(),
  dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFim: z.string().regex(/^\d{2}:\d{2}$/),
  duracaoMin: z.coerce.number().int().min(5).max(240),
  atividade: z.string().trim().min(1).default("CONSULTA"),
});

/** Gera horários de um dia (fuso de Brasília, UTC-3). Idempotente: repetições são ignoradas pelo índice único. */
export async function gerarHorarios(db: Db, ator: Ator, entrada: z.input<typeof gerarSchema>): Promise<number> {
  exigir(ator.perfil, "agenda:escrever");
  const d = gerarSchema.parse(entrada);
  const toMs = (h: string) => new Date(`${d.dia}T${h}:00-03:00`).getTime();
  const ini = toMs(d.horaInicio), fim = toMs(d.horaFim);
  if (!(fim > ini)) throw new Error("Hora final deve ser após a inicial");
  const [prof] = await db.select({ id: usuario.id }).from(usuario).where(eq(usuario.id, d.profissionalId));
  if (!prof) throw new Error("Profissional inexistente");
  const linhas = [];
  for (let t = ini; t + d.duracaoMin * 60000 <= fim; t += d.duracaoMin * 60000) {
    linhas.push({ estabelecimentoId: ator.estabelecimentoId, profissionalId: d.profissionalId, inicio: new Date(t), duracaoMin: d.duracaoMin, atividade: d.atividade });
  }
  if (linhas.length === 0) return 0;
  const ins = await db.insert(agendaHorario).values(linhas).onConflictDoNothing().returning({ id: agendaHorario.id });
  return ins.length;
}

export async function listarDia(db: Db, ator: Ator, dia: string, profissionalId?: string) {
  exigir(ator.perfil, "agenda:ler");
  const ini = new Date(`${dia}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
  const horarios = await db.select({ h: agendaHorario, profissional: usuario.nome }).from(agendaHorario)
    .innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId))
    .where(and(eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), isNull(agendaHorario.excluidoEm), profissionalId ? eq(agendaHorario.profissionalId, profissionalId) : undefined))
    .orderBy(asc(agendaHorario.inicio));
  const ids = horarios.map((x) => x.h.id);
  const ags = ids.length
    ? await db.select({ a: agendamento, nome: cidadao.nome }).from(agendamento).innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId))
        .where(and(inArray(agendamento.horarioId, ids), inArray(agendamento.status, ["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU"])))
    : [];
  // "Preparado" no SIGSS = o paciente já passou pela triagem/preparo de enfermagem no dia
  const preparados = ags.length ? new Set((await db.select({ c: triagem.cidadaoId }).from(triagem).where(and(inArray(triagem.cidadaoId, ags.map((x) => x.a.cidadaoId)), eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm)))).map((x) => x.c)) : new Set<string>();
  const porHorario = new Map(ags.map((x) => [x.a.horarioId, { ...x, preparado: preparados.has(x.a.cidadaoId) }]));
  return horarios.map((x) => ({ ...x, agendamento: porHorario.get(x.h.id) ?? null }));
}

export async function agendar(db: Db, ator: Ator, entrada: { horarioId: string; cidadaoId: string }) {
  exigir(ator.perfil, "agenda:escrever");
  const { horarioId, cidadaoId } = z.object({ horarioId: z.uuid(), cidadaoId: z.uuid() }).parse(entrada);
  return db.transaction(async (tx) => {
    const [h] = await tx.select().from(agendaHorario).where(and(eq(agendaHorario.id, horarioId), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), isNull(agendaHorario.excluidoEm)));
    if (!h) throw new Error("Horário inexistente");
    if (h.inicio.getTime() < Date.now()) throw new Error("Horário no passado");
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente: agendamento bloqueado"); // TR: nada para inativos
    let novo;
    try {
      [novo] = await tx.insert(agendamento).values({ horarioId, cidadaoId }).returning();
    } catch {
      throw new Error("Horário já ocupado");
    }
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: novo.id, acao: "INCLUSAO", depois: novo });
    return novo;
  });
}

export async function cancelarAgendamento(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "agenda:escrever");
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(agendamento).where(and(eq(agendamento.id, id), eq(agendamento.status, "AGENDADO")));
    if (!a) throw new Error("Agendamento não encontrado ou já finalizado");
    await tx.update(agendamento).set({ status: "CANCELADO", atualizadoEm: new Date() }).where(eq(agendamento.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: id, acao: "ALTERACAO", antes: a, depois: { ...a, status: "CANCELADO" } });
  });
}

export const RISCOS = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"] as const;

/** Transição do agendamento do dia. Chegou (com risco) e Faltante só valem para AGENDADO/CHEGOU; desmarcar = CANCELADO. */
export async function mudarSituacao(db: Db, ator: Ator, id: string, acao: "CHEGOU" | "FALTOU" | "DESMARCAR", risco?: (typeof RISCOS)[number]) {
  exigir(ator.perfil, "agenda:escrever");
  z.uuid().parse(id);
  const r = acao === "CHEGOU" ? z.enum(RISCOS).default("NORMAL").parse(risco) : null;
  await db.transaction(async (tx) => {
    const [x] = await tx.select({ a: agendamento }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(and(eq(agendamento.id, id), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), inArray(agendamento.status, ["AGENDADO", "CHEGOU"])));
    if (!x) throw new Error("Agendamento não encontrado ou já finalizado");
    const novo = acao === "CHEGOU" ? { status: "CHEGOU", chegouEm: new Date(), risco: r } : acao === "FALTOU" ? { status: "FALTOU" } : { status: "CANCELADO" };
    await tx.update(agendamento).set({ ...novo, atualizadoEm: new Date() }).where(eq(agendamento.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "agendamento", entidadeId: id, acao: "ALTERACAO", antes: { status: x.a.status }, depois: novo });
  });
}

/** Transfere um agendamento ainda não atendido para outro horário livre da mesma unidade (transferência de agenda do SIGSS). Auditada. */
export async function transferirAgendamento(db: Db, ator: Ator, id: string, novoHorarioId: string) {
  exigir(ator.perfil, "agenda:escrever");
  z.object({ id: z.uuid(), novoHorarioId: z.uuid() }).parse({ id, novoHorarioId });
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(agendamento).where(and(eq(agendamento.id, id), eq(agendamento.status, "AGENDADO")));
    if (!a) throw new Error("Agendamento não encontrado ou já finalizado");
    if (a.horarioId === novoHorarioId) throw new Error("O agendamento já está neste horário");
    const [h] = await tx.select().from(agendaHorario).where(and(eq(agendaHorario.id, novoHorarioId), eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), isNull(agendaHorario.excluidoEm)));
    if (!h) throw new Error("Horário inexistente");
    if (h.inicio.getTime() < Date.now()) throw new Error("Horário no passado");
    try {
      await tx.update(agendamento).set({ horarioId: novoHorarioId, atualizadoEm: new Date() }).where(eq(agendamento.id, id));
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
