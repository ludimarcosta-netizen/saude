import { and, count, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { agendaHorario, agendamento, cidadao, estabelecimento, internacao, loteEstoque } from "@/db/schema";
import { inicioDoDiaNoFuso } from "@/lib/domain/data-hora";

/** Números da tela inicial: uma consulta agregada por indicador, sempre da unidade da sessão. */
export async function resumoInicio(estabelecimentoId: string) {
  const ini = inicioDoDiaNoFuso();
  const fim = new Date(ini.getTime() + 864e5);
  const [[est], [cid], [agHoje], [inter], [venc]] = await Promise.all([
    db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, estabelecimentoId)),
    db.select({ n: count() }).from(cidadao).where(isNull(cidadao.excluidoEm)),
    db.select({ n: count() }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(and(eq(agendaHorario.estabelecimentoId, estabelecimentoId), eq(agendamento.status, "AGENDADO"), isNull(agendamento.excluidoEm), isNull(agendaHorario.excluidoEm), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim))),
    db.select({ n: count() }).from(internacao).where(and(eq(internacao.estabelecimentoId, estabelecimentoId), eq(internacao.status, "INTERNADO"), isNull(internacao.excluidoEm))),
    db.select({ n: count() }).from(loteEstoque)
      .where(and(eq(loteEstoque.estabelecimentoId, estabelecimentoId), isNull(loteEstoque.excluidoEm), sql`${loteEstoque.quantidade} > 0`, sql`${loteEstoque.validade} <= current_date + interval '60 days'`)),
  ]);
  return { unidade: est ? `${est.nome} · CNES ${est.cnes}` : "", cidadaos: cid.n, agendadosHoje: agHoje.n, internados: inter.n, lotesAVencer: venc.n };
}
