import { and, asc, eq, gte, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, estabelecimento, exameLab, vacinacao, loteEstoque, movimentacaoEstoque, produto, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const periodoSchema = z.object({ de: z.iso.date(), ate: z.iso.date() }).refine((p) => p.de <= p.ate, "Período invertido");
const janela = (p: { de: string; ate: string }) => ({ ini: new Date(`${p.de}T00:00:00-03:00`), fim: new Date(new Date(`${p.ate}T00:00:00-03:00`).getTime() + 86400000) });

/** Relatório de Consultas: atendimentos finalizados no período, por profissional (e total). */
export async function relatorioConsultas(db: Db, ator: Ator, periodo: { de: string; ate: string }) {
  exigir(ator.perfil, "prontuario:ler");
  const { ini, fim } = janela(periodoSchema.parse(periodo));
  const porProfissional = await db.select({ profissional: usuario.nome, total: sql<number>`count(*)::int` }).from(atendimento).innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), eq(atendimento.status, "FINALIZADO"), gte(atendimento.finalizadoEm, ini), lt(atendimento.finalizadoEm, fim))).groupBy(usuario.nome).orderBy(sql`count(*) desc`);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "consultas" } });
  return { porProfissional, total: porProfissional.reduce((a, x) => a + x.total, 0) };
}

/** Relatório de Exames: pedidos criados no período por situação. */
export async function relatorioExames(db: Db, ator: Ator, periodo: { de: string; ate: string }) {
  exigir(ator.perfil, "lab:ler");
  const { ini, fim } = janela(periodoSchema.parse(periodo));
  const porSituacao = await db.select({ situacao: exameLab.status, total: sql<number>`count(*)::int` }).from(exameLab)
    .where(and(eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm), gte(exameLab.criadoEm, ini), lt(exameLab.criadoEm, fim))).groupBy(exameLab.status).orderBy(exameLab.status);
  const maisPedidos = await db.select({ exame: exameLab.nomeExame, total: sql<number>`count(*)::int` }).from(exameLab)
    .where(and(eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm), gte(exameLab.criadoEm, ini), lt(exameLab.criadoEm, fim))).groupBy(exameLab.nomeExame).orderBy(sql`count(*) desc`).limit(15);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "exames" } });
  return { porSituacao, maisPedidos };
}

/** Medicamentos controlados: toda movimentação de produto controlado no período, com lote, paciente e responsável (livro de controlados). */
export async function relatorioControlados(db: Db, ator: Ator, periodo: { de: string; ate: string }) {
  exigir(ator.perfil, "estoque:ler");
  const { ini, fim } = janela(periodoSchema.parse(periodo));
  const presc = alias(usuario, "prescritor");
  const r = await db.select({ em: movimentacaoEstoque.em, tipo: movimentacaoEstoque.tipo, quantidade: movimentacaoEstoque.quantidade, produto: produto.nome, lote: loteEstoque.lote, validade: loteEstoque.validade, responsavel: usuario.nome, paciente: cidadao.nome, cns: cidadao.cns, prescritor: presc.nome })
    .from(movimentacaoEstoque).innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId)).innerJoin(produto, eq(produto.id, loteEstoque.produtoId)).innerJoin(usuario, eq(usuario.id, movimentacaoEstoque.usuarioId)).leftJoin(cidadao, eq(cidadao.id, movimentacaoEstoque.cidadaoId)).leftJoin(presc, eq(presc.id, movimentacaoEstoque.prescritorId))
    .where(and(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), eq(produto.controlado, true), gte(movimentacaoEstoque.em, ini), lt(movimentacaoEstoque.em, fim))).orderBy(asc(produto.nome), asc(movimentacaoEstoque.em));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "controlados" } });
  return r;
}

/** Termo de abertura ou encerramento do livro de controlados (Portaria 344/98): unidade, responsável e saldo de cada controlado na data. Auditado. */
export async function termoControlados(db: Db, ator: Ator, tipo: string) {
  exigir(ator.perfil, "estoque:ler");
  const t = z.enum(["ABERTURA", "ENCERRAMENTO"]).parse(tipo);
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const [resp] = await db.select({ nome: usuario.nome, cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, ator.usuarioId));
  const itens = await db.select({ produto: produto.nome, unidade: produto.unidade, saldo: sql<number>`coalesce(sum(${loteEstoque.quantidade}), 0)::int` })
    .from(produto).leftJoin(loteEstoque, and(eq(loteEstoque.produtoId, produto.id), eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId)))
    .where(eq(produto.controlado, true)).groupBy(produto.id).orderBy(asc(produto.nome));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: `termo_controlados_${t}` } });
  return { tipo: t, unidade: u, responsavel: resp, itens, data: new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10) };
}

/** Vacinação (SI-PNI): doses aplicadas no período por imunobiológico e dose, e total de pessoas vacinadas. */
export async function relatorioVacinas(db: Db, ator: Ator, periodo: { de: string; ate: string }) {
  exigir(ator.perfil, "prontuario:ler");
  const p = periodoSchema.parse(periodo);
  const filtro = and(eq(vacinacao.estabelecimentoId, ator.estabelecimentoId), isNull(vacinacao.excluidoEm), gte(vacinacao.aplicadaEm, p.de), sql`${vacinacao.aplicadaEm} <= ${p.ate}`);
  const doses = await db.select({ imunobiologico: vacinacao.imunobiologico, dose: vacinacao.dose, total: sql<number>`count(*)::int` }).from(vacinacao).where(filtro).groupBy(vacinacao.imunobiologico, vacinacao.dose).orderBy(vacinacao.imunobiologico, vacinacao.dose);
  const [{ pessoas }] = await db.select({ pessoas: sql<number>`count(distinct ${vacinacao.cidadaoId})::int` }).from(vacinacao).where(filtro);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "vacinas" } });
  return { doses, pessoas };
}

/**
 * Doses aprazadas (SIPNI: aprazamento): vacinas com data da próxima dose no período ou já vencida, sem dose posterior do mesmo imunobiológico para o paciente.
 * Lista nomes (dado de saúde): exige leitura de prontuário e fica registrada na auditoria.
 */
export async function relatorioVacinasAprazadas(db: Db, ator: Ator, periodo: { de: string; ate: string }) {
  exigir(ator.perfil, "prontuario:ler");
  const p = periodoSchema.parse(periodo);
  const linhas = await db.select({ id: vacinacao.id, cidadaoId: vacinacao.cidadaoId, nome: cidadao.nome, imunobiologico: vacinacao.imunobiologico, dose: vacinacao.dose, proximaDose: vacinacao.proximaDose, aplicadaEm: vacinacao.aplicadaEm })
    .from(vacinacao).innerJoin(cidadao, eq(cidadao.id, vacinacao.cidadaoId))
    .where(and(eq(vacinacao.estabelecimentoId, ator.estabelecimentoId), isNull(vacinacao.excluidoEm), isNotNull(vacinacao.proximaDose), sql`${vacinacao.proximaDose} <= ${p.ate}`,
      sql`not exists (select 1 from vacinacao v2 where v2.cidadao_id = ${vacinacao.cidadaoId} and v2.imunobiologico = ${vacinacao.imunobiologico} and v2.excluido_em is null and v2.aplicada_em > ${vacinacao.aplicadaEm})`))
    .orderBy(vacinacao.proximaDose).limit(500);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "vacinas_aprazadas" } });
  const hojeBr = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  return linhas.map((l) => ({ ...l, atrasada: l.proximaDose! < hojeBr }));
}

/**
 * Consumo médio mensal (SIGSS: relatório "consumoMedioMensal"): por produto, o que saiu da unidade nos últimos `meses` meses (dispensação a pacientes e transferência a outras unidades),
 * a média por mês, o saldo atual (lotes dentro da validade) e a cobertura em meses (saldo ÷ média). Produtos sem saída no período aparecem se tiverem saldo.
 */
export async function relatorioConsumoMedio(db: Db, ator: Ator, meses: number | string = 3) {
  exigir(ator.perfil, "estoque:ler");
  const m = z.coerce.number().int().min(1).max(24).parse(meses);
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const d = new Date(`${hoje}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - m);
  const ini = new Date(`${d.toISOString().slice(0, 10)}T00:00:00-03:00`);
  const saidas = await db.select({ produtoId: produto.id, nome: produto.nome, unidade: produto.unidade, controlado: produto.controlado,
      dispensado: sql<number>`coalesce(sum(${movimentacaoEstoque.quantidade}) filter (where ${movimentacaoEstoque.tipo} = 'DISPENSACAO'), 0)::int`,
      transferido: sql<number>`coalesce(sum(${movimentacaoEstoque.quantidade}) filter (where ${movimentacaoEstoque.tipo} = 'TRANSFERENCIA_SAIDA'), 0)::int` })
    .from(movimentacaoEstoque).innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId)).innerJoin(produto, eq(produto.id, loteEstoque.produtoId))
    .where(and(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), gte(movimentacaoEstoque.em, ini), sql`${movimentacaoEstoque.tipo} in ('DISPENSACAO','TRANSFERENCIA_SAIDA')`))
    .groupBy(produto.id, produto.nome, produto.unidade, produto.controlado);
  const saldos = await db.select({ produtoId: loteEstoque.produtoId, saldo: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} >= ${hoje}), 0)::int` })
    .from(loteEstoque).where(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId)).groupBy(loteEstoque.produtoId);
  const saldoDe = new Map(saldos.map((x) => [x.produtoId, x.saldo]));
  const linhas = saidas.map((x) => {
    const total = x.dispensado + x.transferido, media = Math.round((total / m) * 10) / 10, saldo = saldoDe.get(x.produtoId) ?? 0;
    return { ...x, total, mediaMensal: media, saldo, coberturaMeses: media > 0 ? Math.round((saldo / media) * 10) / 10 : null };
  }).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome)).slice(0, 500);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "consumo_medio", meses: m } });
  return { meses: m, linhas };
}
