import { and, asc, desc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendaHorario, agendamento, atendimento, auditLog, chamadaAtendimento, cidadao, triagem, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const ORDEM_RISCO = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"] as const;
export type Etapa = "CONSULTA" | "TRIAGEM";
/** Tempo-alvo de espera por classificação de risco, em minutos (SIGSS tb_classificacao_risco.clri_tempo): emergência 0, muito urgente 10, urgente 60, pouco urgente 120, normal 240. */
export const TEMPO_ALVO_MIN: Record<(typeof ORDEM_RISCO)[number], number> = { EMERGENCIA: 0, MUITO_URGENTE: 10, URGENTE: 60, POUCO_URGENTE: 120, NORMAL: 240 };
export type Situacao = "AGUARDANDO" | "EM_ATENDIMENTO" | "ATENDIDO";

/**
 * Fila do dia por classificação de risco (SIGSS: Agenda de Atendimento de Consulta Integrada).
 * Parte da triagem mais recente do dia de cada paciente; a situação vem do atendimento do mesmo dia:
 * sem atendimento = AGUARDANDO, rascunho = EM_ATENDIMENTO, finalizado = ATENDIDO. Ordena por risco e, dentro dele, por chegada.
 */
export async function filaDoDia(db: Db, ator: Ator, dia: string, agoraMs: number = Date.now()) {
  exigir(ator.perfil, "prontuario:ler");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data inválida");
  const ini = new Date(`${dia}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
  const [tri, ats, ags] = await Promise.all([
    db.select({ t: triagem, nome: cidadao.nome, nascimento: cidadao.nascimento }).from(triagem).innerJoin(cidadao, eq(cidadao.id, triagem.cidadaoId))
      .where(and(eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm))).orderBy(asc(triagem.medidaEm)),
    db.select({ c: atendimento.cidadaoId, status: atendimento.status }).from(atendimento)
      .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), gte(atendimento.criadoEm, ini), lt(atendimento.criadoEm, fim), isNull(atendimento.excluidoEm))),
    // especialidade (SIGSS: "Especialidades de atendimento"): CBO do profissional da consulta agendada do paciente no dia
    db.select({ c: agendamento.cidadaoId, cbo: usuario.cbo, urgencia: agendamento.urgencia, obs: agendamento.observacao }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId)).innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId))
      .where(and(eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), inArray(agendamento.status, ["AGENDADO", "CHEGOU", "CONSULTADO"]), isNull(agendamento.excluidoEm))),
  ]);
  const cbosPor = new Map<string, Set<string>>();
  for (const a of ags) if (a.cbo) cbosPor.set(a.c, (cbosPor.get(a.c) ?? new Set()).add(a.cbo));
  const urgentes = new Set(ags.filter((a) => a.urgencia).map((a) => a.c)); // urgência marcada ao agendar (SIGSS: agco_is_urgencia)
  const obsPor = new Map<string, string>();
  for (const a of ags) if (a.obs) obsPor.set(a.c, [obsPor.get(a.c), a.obs].filter(Boolean).join(" · "));
  const ultima = new Map(tri.map((x) => [x.t.cidadaoId, x])); // a última triagem do dia prevalece (reclassificação)
  const primeira = new Map<string, Date>();
  for (const x of tri) if (!primeira.has(x.t.cidadaoId)) primeira.set(x.t.cidadaoId, x.t.medidaEm);
  const porC = new Map<string, Situacao>();
  for (const a of ats) porC.set(a.c, a.status === "FINALIZADO" && porC.get(a.c) !== "EM_ATENDIMENTO" ? "ATENDIDO" : a.status === "RASCUNHO" ? "EM_ATENDIMENTO" : (porC.get(a.c) ?? "ATENDIDO"));
  const linhas = [...ultima.values()].filter((x) => x.t.risco).map((x) => ({
    cidadaoId: x.t.cidadaoId, nome: x.nome, nascimento: x.nascimento, risco: x.t.risco as (typeof ORDEM_RISCO)[number],
    chegada: primeira.get(x.t.cidadaoId)!, preparadoEm: x.t.medidaEm, situacao: porC.get(x.t.cidadaoId) ?? ("AGUARDANDO" as Situacao), cbos: [...(cbosPor.get(x.t.cidadaoId) ?? [])],
    urgencia: urgentes.has(x.t.cidadaoId), obs: obsPor.get(x.t.cidadaoId) ?? "",
  }));
  linhas.sort((a, b) => ORDEM_RISCO.indexOf(a.risco) - ORDEM_RISCO.indexOf(b.risco) || a.chegada.getTime() - b.chegada.getTime());
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "fila_integrada", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  const agora = agoraMs; // tempo de espera (SIGSS: "Tempo de Espera"): da chegada até agora, só para quem aguarda
  return linhas.map((l, i) => {
    const esperaMin = l.situacao === "AGUARDANDO" ? Math.max(0, Math.round((agora - l.chegada.getTime()) / 60000)) : null;
    return { ...l, ficha: i + 1, esperaMin, alvoMin: TEMPO_ALVO_MIN[l.risco], atrasado: esperaMin !== null && esperaMin > TEMPO_ALVO_MIN[l.risco] };
  });
}

/**
 * Reclassificação de risco (SIGSS: Consulta Integrada › Reclassificar): troca só a classificação de quem já foi triado hoje na unidade.
 * Grava uma nova triagem apenas com o risco (a última do dia prevalece na fila) e deixa o rastro em auditoria com o risco anterior.
 */
export async function reclassificarRisco(db: Db, ator: Ator, cidadaoId: string, risco: string) {
  exigir(ator.perfil, "prontuario:escrever");
  const r = z.object({ id: z.uuid(), risco: z.enum(ORDEM_RISCO) }).parse({ id: cidadaoId, risco });
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const ini = new Date(`${hoje}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
  return db.transaction(async (tx) => {
    const hoje_ = await tx.select({ risco: triagem.risco, em: triagem.medidaEm }).from(triagem)
      .where(and(eq(triagem.cidadaoId, r.id), eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm))).orderBy(asc(triagem.medidaEm));
    const ultima = hoje_.filter((x) => x.risco).at(-1);
    if (!ultima) throw new Error("Paciente não está na fila de hoje: faça a triagem antes de reclassificar");
    if (ultima.risco === r.risco) throw new Error("O paciente já está com este risco");
    const [t] = await tx.insert(triagem).values({ cidadaoId: r.id, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, medidaEm: new Date(), risco: r.risco, observacao: `Reclassificação de risco (${ultima.risco} → ${r.risco})` }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "triagem", entidadeId: t.id, acao: "INCLUSAO", antes: { risco: ultima.risco }, depois: { risco: r.risco } });
    return t;
  });
}

const nomePublico = (nome: string) => { const p = nome.trim().split(/\s+/); return p.length < 2 ? p[0] : `${p[0]} ${p[p.length - 1][0]}.`; };

/** Chama o paciente da fila para o consultório/local (SIGSS: Chamar). Só quem aguarda atendimento hoje; guarda o local e grava auditoria. */
export async function chamarPaciente(db: Db, ator: Ator, cidadaoId: string, local: string) {
  exigir(ator.perfil, "fila:chamar");
  const d = z.object({ id: z.uuid(), local: z.string().trim().min(1, "Informe o local de atendimento").max(60) }).parse({ id: cidadaoId, local });
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const naFila = (await filaDoDia(db, ator, hoje)).find((x) => x.cidadaoId === d.id);
  if (!naFila) throw new Error("Paciente não está na fila de hoje");
  if (naFila.situacao === "ATENDIDO") throw new Error("Paciente já foi atendido");
  const [c] = await db.insert(chamadaAtendimento).values({ cidadaoId: d.id, estabelecimentoId: ator.estabelecimentoId, chamadoPorId: ator.usuarioId, local: d.local }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chamada_atendimento", entidadeId: c.id, acao: "INCLUSAO", depois: { cidadaoId: d.id, local: d.local } });
  return c;
}

/** Último local usado pelo profissional (o SIGSS reaproveita o local da chamada anterior) e as últimas chamadas da unidade para o painel, só com nome público. */
export async function ultimoLocal(db: Db, ator: Ator, etapa: Etapa = "CONSULTA") {
  exigir(ator.perfil, "fila:chamar");
  const [x] = await db.select({ local: chamadaAtendimento.local }).from(chamadaAtendimento).where(and(eq(chamadaAtendimento.chamadoPorId, ator.usuarioId), eq(chamadaAtendimento.etapa, etapa))).orderBy(desc(chamadaAtendimento.chamadoEm)).limit(1);
  return x?.local ?? "";
}
export async function chamadasRecentes(db: Db, ator: Ator, limite = 4, etapa: Etapa = "CONSULTA") {
  exigir(ator.perfil, "fila:ver");
  const ini = new Date(`${new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)}T00:00:00-03:00`);
  const l = await db.select({ nome: cidadao.nome, local: chamadaAtendimento.local, em: chamadaAtendimento.chamadoEm }).from(chamadaAtendimento).innerJoin(cidadao, eq(cidadao.id, chamadaAtendimento.cidadaoId))
    .where(and(eq(chamadaAtendimento.estabelecimentoId, ator.estabelecimentoId), gte(chamadaAtendimento.chamadoEm, ini), eq(chamadaAtendimento.etapa, etapa))).orderBy(desc(chamadaAtendimento.chamadoEm)).limit(limite);
  return l.map((x) => ({ nome: nomePublico(x.nome), local: x.local, em: x.em }));
}

/** Agendamentos do dia cancelados ou desmarcados na unidade, com o motivo (SIGSS: "Mostrar Faltante, Canc./Desm."). Leitura auditada. */
export async function canceladosDoDia(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "prontuario:ler");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data inválida");
  const ini = new Date(`${dia}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
  const l = await db.select({ id: agendamento.id, cidadaoId: agendamento.cidadaoId, nome: cidadao.nome, inicio: agendaHorario.inicio, profissional: usuario.nome, motivo: agendamento.motivoCancelamento })
    .from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId)).innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId)).innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId))
    .where(and(eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim), eq(agendamento.status, "CANCELADO"), isNull(agendamento.excluidoEm)))
    .orderBy(asc(agendaHorario.inicio));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "fila_integrada", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { cancelados: true } });
  return l;
}
