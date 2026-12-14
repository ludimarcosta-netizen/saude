import { and, asc, desc, eq, gt, gte, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, estabelecimento, loteEstoque, movimentacaoEstoque, pedidoDistribuicao, pedidoDistribuicaoItem, produto } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const qtd = z.coerce.number().int().positive().max(1_000_000);
export const pedidoSchema = z.object({
  fornecedorId: z.uuid(),
  observacao: z.string().trim().max(500).optional(),
  itens: z.array(z.object({ produtoId: z.uuid(), quantidade: qtd })).min(1, "Inclua ao menos um produto").max(100),
});

export async function solicitarPedido(db: Db, ator: Ator, entrada: z.input<typeof pedidoSchema>) {
  exigir(ator.perfil, "estoque:escrever");
  const d = pedidoSchema.parse(entrada);
  if (d.fornecedorId === ator.estabelecimentoId) throw new Error("O fornecedor deve ser outra unidade");
  const ids = [...new Set(d.itens.map((i) => i.produtoId))];
  if (ids.length !== d.itens.length) throw new Error("Produto repetido no pedido");
  return db.transaction(async (tx) => {
    const [f] = await tx.select({ id: estabelecimento.id }).from(estabelecimento).where(eq(estabelecimento.id, d.fornecedorId));
    if (!f) throw new Error("Unidade fornecedora inexistente");
    const ativos = await tx.select({ id: produto.id }).from(produto).where(and(inArray(produto.id, ids), eq(produto.ativo, true)));
    if (ativos.length !== ids.length) throw new Error("Produto inexistente ou inativo");
    const [p] = await tx.insert(pedidoDistribuicao).values({ solicitanteId: ator.estabelecimentoId, fornecedorId: d.fornecedorId, solicitadoPorId: ator.usuarioId, observacao: d.observacao || null }).returning();
    await tx.insert(pedidoDistribuicaoItem).values(d.itens.map((i) => ({ pedidoId: p.id, produtoId: i.produtoId, quantidadeSolicitada: i.quantidade })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "pedido_distribuicao", entidadeId: p.id, acao: "INCLUSAO", depois: { id: p.id, fornecedorId: d.fornecedorId, itens: d.itens.length } });
    return p;
  });
}

/**
 * Atende o pedido pela unidade fornecedora: transfere por FEFO (lotes vencidos não contam) o mínimo entre o solicitado e o disponível.
 * Cada baixa é um UPDATE condicional; saída e entrada ocorrem na mesma transação. Sem nada disponível, o pedido não é atendido.
 */
export async function atenderPedido(db: Db, ator: Ator, pedidoId: string) {
  exigir(ator.perfil, "estoque:escrever");
  return db.transaction(async (tx) => {
    const [p] = await tx.update(pedidoDistribuicao).set({ status: "EM_ATENDIMENTO", atualizadoEm: new Date() })
      .where(and(eq(pedidoDistribuicao.id, pedidoId), eq(pedidoDistribuicao.fornecedorId, ator.estabelecimentoId), eq(pedidoDistribuicao.status, "SOLICITADO"))).returning();
    if (!p) throw new Error("Pedido não encontrado nesta unidade ou já atendido/cancelado");
    const itens = await tx.select().from(pedidoDistribuicaoItem).where(eq(pedidoDistribuicaoItem.pedidoId, pedidoId));
    let total = 0, completo = true;
    for (const it of itens) {
      const lotes = await tx.select().from(loteEstoque)
        .where(and(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), eq(loteEstoque.produtoId, it.produtoId), gt(loteEstoque.quantidade, 0), gte(loteEstoque.validade, hoje())))
        .orderBy(asc(loteEstoque.validade), asc(loteEstoque.lote));
      let falta = it.quantidadeSolicitada;
      for (const l of lotes) {
        if (falta === 0) break;
        const retirar = Math.min(falta, l.quantidade);
        const r = await tx.update(loteEstoque).set({ quantidade: sql`${loteEstoque.quantidade} - ${retirar}`, atualizadoEm: new Date() })
          .where(and(eq(loteEstoque.id, l.id), gte(loteEstoque.quantidade, retirar))).returning({ id: loteEstoque.id });
        if (r.length === 0) continue;
        const [dest] = await tx.insert(loteEstoque).values({ estabelecimentoId: p.solicitanteId, produtoId: it.produtoId, lote: l.lote, validade: l.validade, quantidade: retirar, cnpjFabricante: l.cnpjFabricante, valorUnitario: l.valorUnitario })
          .onConflictDoUpdate({ target: [loteEstoque.estabelecimentoId, loteEstoque.produtoId, loteEstoque.lote, loteEstoque.validade], set: { quantidade: sql`${loteEstoque.quantidade} + ${retirar}`, valorUnitario: sql`coalesce(${loteEstoque.valorUnitario}, ${l.valorUnitario}::numeric)`, atualizadoEm: new Date() } }).returning({ id: loteEstoque.id });
        const motivo = `Pedido de distribuição ${pedidoId}`;
        await tx.insert(movimentacaoEstoque).values([
          { loteId: l.id, tipo: "TRANSFERENCIA_SAIDA", quantidade: retirar, valorUnitario: l.valorUnitario, usuarioId: ator.usuarioId, motivo },
          { loteId: dest.id, tipo: "TRANSFERENCIA_ENTRADA", quantidade: retirar, valorUnitario: l.valorUnitario, usuarioId: ator.usuarioId, motivo },
        ]);
        falta -= retirar;
      }
      const atendida = it.quantidadeSolicitada - falta;
      if (falta > 0) completo = false;
      total += atendida;
      await tx.update(pedidoDistribuicaoItem).set({ quantidadeAtendida: atendida }).where(eq(pedidoDistribuicaoItem.id, it.id));
    }
    if (total === 0) throw new Error("Nenhum item disponível em estoque (lotes vencidos não contam)"); // desfaz tudo, inclusive o status
    const [f] = await tx.update(pedidoDistribuicao).set({ status: completo ? "ATENDIDO" : "ATENDIDO_PARCIAL", atendidoPorId: ator.usuarioId, atendidoEm: new Date(), atualizadoEm: new Date() }).where(eq(pedidoDistribuicao.id, pedidoId)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "pedido_distribuicao", entidadeId: pedidoId, acao: "ALTERACAO", antes: { status: "SOLICITADO" }, depois: { status: f.status, unidades: total } });
    return f;
  });
}

export async function cancelarPedido(db: Db, ator: Ator, pedidoId: string) {
  exigir(ator.perfil, "estoque:escrever");
  z.uuid().parse(pedidoId);
  return db.transaction(async (tx) => {
    const [p] = await tx.update(pedidoDistribuicao).set({ status: "CANCELADO", atualizadoEm: new Date() })
      .where(and(eq(pedidoDistribuicao.id, pedidoId), eq(pedidoDistribuicao.solicitanteId, ator.estabelecimentoId), eq(pedidoDistribuicao.status, "SOLICITADO"))).returning();
    if (!p) throw new Error("Pedido não encontrado nesta unidade ou já atendido/cancelado");
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "pedido_distribuicao", entidadeId: pedidoId, acao: "ALTERACAO", antes: { status: "SOLICITADO" }, depois: { status: "CANCELADO" } });
    return p;
  });
}

/** Pedidos em que a unidade é solicitante ou fornecedora, com itens e nomes. */
export async function pedidosDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "estoque:ler");
  const ps = await db.select().from(pedidoDistribuicao).where(or(eq(pedidoDistribuicao.solicitanteId, ator.estabelecimentoId), eq(pedidoDistribuicao.fornecedorId, ator.estabelecimentoId))).orderBy(desc(pedidoDistribuicao.solicitadoEm)).limit(50);
  const itens = ps.length ? await db.select({ i: pedidoDistribuicaoItem, nome: produto.nome }).from(pedidoDistribuicaoItem).innerJoin(produto, eq(produto.id, pedidoDistribuicaoItem.produtoId)).where(inArray(pedidoDistribuicaoItem.pedidoId, ps.map((p) => p.id))) : [];
  const unidades = new Map((await db.select({ id: estabelecimento.id, nome: estabelecimento.nome }).from(estabelecimento)).map((e) => [e.id, e.nome]));
  return ps.map((p) => ({ p, solicitante: unidades.get(p.solicitanteId) ?? "?", fornecedor: unidades.get(p.fornecedorId) ?? "?", itens: itens.filter((x) => x.i.pedidoId === p.id) }));
}

/** Guia de transferência de estoque (o que saiu de fato, por lote) para impressão. Vale para a unidade que pediu ou a que atendeu. Auditada. */
export async function guiaTransferenciaParaImpressao(db: Db, ator: Ator, pedidoId: string) {
  exigir(ator.perfil, "estoque:ler");
  z.uuid().parse(pedidoId);
  const [p] = await db.select().from(pedidoDistribuicao).where(and(eq(pedidoDistribuicao.id, pedidoId), or(eq(pedidoDistribuicao.solicitanteId, ator.estabelecimentoId), eq(pedidoDistribuicao.fornecedorId, ator.estabelecimentoId))));
  if (!p) throw new Error("Pedido não encontrado");
  if (!["ATENDIDO", "ATENDIDO_PARCIAL"].includes(p.status)) throw new Error("O pedido ainda não foi atendido");
  const saidas = await db.select({ produto: produto.nome, unidade: produto.unidade, lote: loteEstoque.lote, validade: loteEstoque.validade, quantidade: movimentacaoEstoque.quantidade })
    .from(movimentacaoEstoque).innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId)).innerJoin(produto, eq(produto.id, loteEstoque.produtoId))
    .where(and(eq(movimentacaoEstoque.tipo, "TRANSFERENCIA_SAIDA"), eq(movimentacaoEstoque.motivo, `Pedido de distribuição ${pedidoId}`))).orderBy(asc(produto.nome), asc(loteEstoque.validade));
  const nomes = new Map((await db.select({ id: estabelecimento.id, nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(inArray(estabelecimento.id, [p.solicitanteId, p.fornecedorId]))).map((e) => [e.id, e]));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "pedido_distribuicao", entidadeId: pedidoId, acao: "LEITURA", depois: { impresso: "guia_transferencia" } });
  return { p, origem: nomes.get(p.fornecedorId)!, destino: nomes.get(p.solicitanteId)!, saidas };
}
