import { and, asc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, exameLab, loteEstoque, movimentacaoEstoque, produto, usuario } from "@/db/schema";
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
  const r = await db.select({ em: movimentacaoEstoque.em, tipo: movimentacaoEstoque.tipo, quantidade: movimentacaoEstoque.quantidade, produto: produto.nome, lote: loteEstoque.lote, validade: loteEstoque.validade, responsavel: usuario.nome, paciente: cidadao.nome, cns: cidadao.cns })
    .from(movimentacaoEstoque).innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId)).innerJoin(produto, eq(produto.id, loteEstoque.produtoId)).innerJoin(usuario, eq(usuario.id, movimentacaoEstoque.usuarioId)).leftJoin(cidadao, eq(cidadao.id, movimentacaoEstoque.cidadaoId))
    .where(and(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), eq(produto.controlado, true), gte(movimentacaoEstoque.em, ini), lt(movimentacaoEstoque.em, fim))).orderBy(asc(produto.nome), asc(movimentacaoEstoque.em));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "controlados" } });
  return r;
}
