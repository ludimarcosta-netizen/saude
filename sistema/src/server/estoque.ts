import { and, asc, eq, gt, gte, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, loteEstoque, movimentacaoEstoque, produto } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); // data em Brasília

export const produtoSchema = z.object({ nome: z.string().trim().min(2).max(200), unidade: z.string().trim().min(1).max(10), controlado: z.coerce.boolean().default(false) });

export async function criarProduto(db: Db, ator: Ator, entrada: z.input<typeof produtoSchema>) {
  exigir(ator.perfil, "estoque:escrever");
  const d = produtoSchema.parse(entrada);
  const [p] = await db.insert(produto).values(d).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "produto", entidadeId: p.id, acao: "INCLUSAO", depois: p });
  return p;
}

const qtd = z.coerce.number().int().positive().max(1_000_000);

export async function registrarEntrada(db: Db, ator: Ator, e: { produtoId: string; lote: string; validade: string; quantidade: number | string }) {
  exigir(ator.perfil, "estoque:escrever");
  const d = z.object({ produtoId: z.uuid(), lote: z.string().trim().min(1).max(30), validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), quantidade: qtd }).parse(e);
  if (d.validade < hoje()) throw new Error("Lote já vencido: entrada recusada");
  return db.transaction(async (tx) => {
    const [pr] = await tx.select().from(produto).where(and(eq(produto.id, d.produtoId), eq(produto.ativo, true), isNull(produto.excluidoEm)));
    if (!pr) throw new Error("Produto inexistente ou inativo");
    const [l] = await tx.insert(loteEstoque)
      .values({ estabelecimentoId: ator.estabelecimentoId, produtoId: d.produtoId, lote: d.lote, validade: d.validade, quantidade: d.quantidade })
      .onConflictDoUpdate({ target: [loteEstoque.estabelecimentoId, loteEstoque.produtoId, loteEstoque.lote, loteEstoque.validade], set: { quantidade: sql`${loteEstoque.quantidade} + ${d.quantidade}`, atualizadoEm: new Date() } })
      .returning();
    await tx.insert(movimentacaoEstoque).values({ loteId: l.id, tipo: "ENTRADA", quantidade: d.quantidade, usuarioId: ator.usuarioId });
    return l;
  });
}

/**
 * Dispensa pelo critério FEFO (primeiro que vence, primeiro que sai), ignorando lotes vencidos.
 * A baixa é atômica (UPDATE condicional): acessos simultâneos nunca geram saldo negativo.
 */
export async function dispensar(db: Db, ator: Ator, e: { produtoId: string; cidadaoId: string; quantidade: number | string }) {
  exigir(ator.perfil, "estoque:escrever");
  const d = z.object({ produtoId: z.uuid(), cidadaoId: z.uuid(), quantidade: qtd }).parse(e);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente: dispensação bloqueada");
    const lotes = await tx.select().from(loteEstoque)
      .where(and(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), eq(loteEstoque.produtoId, d.produtoId), gt(loteEstoque.quantidade, 0), gte(loteEstoque.validade, hoje())))
      .orderBy(asc(loteEstoque.validade), asc(loteEstoque.lote));
    let falta = d.quantidade;
    const usados: { lote: string; quantidade: number }[] = [];
    for (const l of lotes) {
      if (falta === 0) break;
      const retirar = Math.min(falta, l.quantidade);
      const r = await tx.update(loteEstoque).set({ quantidade: sql`${loteEstoque.quantidade} - ${retirar}`, atualizadoEm: new Date() })
        .where(and(eq(loteEstoque.id, l.id), gte(loteEstoque.quantidade, retirar))).returning({ id: loteEstoque.id });
      if (r.length === 0) continue; // outro acesso consumiu: tenta o próximo lote
      await tx.insert(movimentacaoEstoque).values({ loteId: l.id, tipo: "DISPENSACAO", quantidade: retirar, cidadaoId: d.cidadaoId, usuarioId: ator.usuarioId });
      usados.push({ lote: l.lote, quantidade: retirar });
      falta -= retirar;
    }
    if (falta > 0) throw new Error("Estoque insuficiente (lotes vencidos não contam)"); // desfaz tudo (transação)
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "dispensacao", entidadeId: d.cidadaoId, acao: "INCLUSAO", depois: { produtoId: d.produtoId, usados } });
    return usados;
  });
}

export async function saldo(db: Db, ator: Ator) {
  exigir(ator.perfil, "estoque:ler");
  return db.select({ produtoId: produto.id, nome: produto.nome, unidade: produto.unidade, controlado: produto.controlado,
      total: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} >= ${hoje()}), 0)::int`,
      vencido: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} < ${hoje()}), 0)::int`,
      proxVencimento: sql<string | null>`min(${loteEstoque.validade}) filter (where ${loteEstoque.quantidade} > 0 and ${loteEstoque.validade} >= ${hoje()})` })
    .from(produto)
    .leftJoin(loteEstoque, and(eq(loteEstoque.produtoId, produto.id), eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId)))
    .where(and(eq(produto.ativo, true), isNull(produto.excluidoEm)))
    .groupBy(produto.id).orderBy(asc(produto.nome));
}
