import { and, asc, eq, gte, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, triagem } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const ORDEM_RISCO = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"] as const;
export type Situacao = "AGUARDANDO" | "EM_ATENDIMENTO" | "ATENDIDO";

/**
 * Fila do dia por classificação de risco (SIGSS: Agenda de Atendimento de Consulta Integrada).
 * Parte da triagem mais recente do dia de cada paciente; a situação vem do atendimento do mesmo dia:
 * sem atendimento = AGUARDANDO, rascunho = EM_ATENDIMENTO, finalizado = ATENDIDO. Ordena por risco e, dentro dele, por chegada.
 */
export async function filaDoDia(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "prontuario:ler");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data inválida");
  const ini = new Date(`${dia}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
  const [tri, ats] = await Promise.all([
    db.select({ t: triagem, nome: cidadao.nome, nascimento: cidadao.nascimento }).from(triagem).innerJoin(cidadao, eq(cidadao.id, triagem.cidadaoId))
      .where(and(eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm))).orderBy(asc(triagem.medidaEm)),
    db.select({ c: atendimento.cidadaoId, status: atendimento.status }).from(atendimento)
      .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), gte(atendimento.criadoEm, ini), lt(atendimento.criadoEm, fim), isNull(atendimento.excluidoEm))),
  ]);
  const ultima = new Map(tri.map((x) => [x.t.cidadaoId, x])); // a última triagem do dia prevalece (reclassificação)
  const primeira = new Map<string, Date>();
  for (const x of tri) if (!primeira.has(x.t.cidadaoId)) primeira.set(x.t.cidadaoId, x.t.medidaEm);
  const porC = new Map<string, Situacao>();
  for (const a of ats) porC.set(a.c, a.status === "FINALIZADO" && porC.get(a.c) !== "EM_ATENDIMENTO" ? "ATENDIDO" : a.status === "RASCUNHO" ? "EM_ATENDIMENTO" : (porC.get(a.c) ?? "ATENDIDO"));
  const linhas = [...ultima.values()].filter((x) => x.t.risco).map((x) => ({
    cidadaoId: x.t.cidadaoId, nome: x.nome, nascimento: x.nascimento, risco: x.t.risco as (typeof ORDEM_RISCO)[number],
    chegada: primeira.get(x.t.cidadaoId)!, preparadoEm: x.t.medidaEm, situacao: porC.get(x.t.cidadaoId) ?? ("AGUARDANDO" as Situacao),
  }));
  linhas.sort((a, b) => ORDEM_RISCO.indexOf(a.risco) - ORDEM_RISCO.indexOf(b.risco) || a.chegada.getTime() - b.chegada.getTime());
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "fila_integrada", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  const agora = Date.now(); // tempo de espera (SIGSS: "Tempo de Espera"): da chegada até agora, só para quem aguarda
  return linhas.map((l, i) => ({ ...l, ficha: i + 1, esperaMin: l.situacao === "AGUARDANDO" ? Math.max(0, Math.round((agora - l.chegada.getTime()) / 60000)) : null }));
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
