import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const dia = (n: number) => new Date(Date.now() - 3 * 3600000 + n * 86400000).toISOString().slice(0, 10);

describe("pedido de distribuição entre unidades (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); d: typeof import("@/server/distribuicao"); e: typeof import("@/server/estoque") };
  let forn: { usuarioId: string; estabelecimentoId: string; perfil: "ADMIN" }, sol: typeof forn, prod = "";
  const saldoLote = async (estab: string) => (await m.db.select().from(m.s.loteEstoque).where(and(eq(m.s.loteEstoque.estabelecimentoId, estab), eq(m.s.loteEstoque.produtoId, prod)))).reduce((a, l) => a + l.quantidade, 0);
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, d: await import("@/server/distribuicao"), e: await import("@/server/estoque") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a, b] = await db.insert(s.estabelecimento).values([{ cnes: `9${suf}1`.slice(0, 7), nome: `Central ${suf}`, tipo: "UBS" }, { cnes: `8${suf}2`.slice(0, 7), nome: `Posto ${suf}`, tipo: "UBS" }]).returning();
    forn = { usuarioId: u.id, estabelecimentoId: a.id, perfil: "ADMIN" }; sol = { usuarioId: u.id, estabelecimentoId: b.id, perfil: "ADMIN" };
    prod = (await m.e.criarProduto(db, forn, { nome: `Produto Dist ${suf}`, unidade: "CP" } as never)).id;
    await m.e.registrarEntrada(db, forn, { produtoId: prod, lote: "A", validade: dia(30), quantidade: 5 });
    await m.e.registrarEntrada(db, forn, { produtoId: prod, lote: "B", validade: dia(90), quantidade: 10 });
    await m.e.registrarEntrada(db, forn, { produtoId: prod, lote: "VENC", validade: dia(-5), quantidade: 100 }).catch(() => undefined); // vencido é recusado
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("atende por FEFO entre unidades, mantém o total e registra as movimentações", async () => {
    const p = await m.d.solicitarPedido(m.db, sol, { fornecedorId: forn.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 8 }] });
    await m.db.update(m.s.loteEstoque).set({ valorUnitario: "2.5000" }).where(and(eq(m.s.loteEstoque.estabelecimentoId, forn.estabelecimentoId), eq(m.s.loteEstoque.produtoId, prod), eq(m.s.loteEstoque.lote, "A"))); // só o lote A tem custo
    const r = await m.d.atenderPedido(m.db, forn, p.id);
    expect(r.status).toBe("ATENDIDO");
    expect(await saldoLote(forn.estabelecimentoId)).toBe(7);
    expect(await saldoLote(sol.estabelecimentoId)).toBe(8);
    const lotes = await m.db.select().from(m.s.loteEstoque).where(and(eq(m.s.loteEstoque.estabelecimentoId, sol.estabelecimentoId), eq(m.s.loteEstoque.produtoId, prod)));
    expect(lotes.map((l) => `${l.lote}:${l.quantidade}`).sort()).toEqual(["A:5", "B:3"]); // lote que vence primeiro sai primeiro
    expect(lotes.map((l) => `${l.lote}:${l.valorUnitario === null ? "-" : Number(l.valorUnitario)}`).sort()).toEqual(["A:2.5", "B:-"]); // o custo do lote acompanha a transferência (sem custo continua sem custo)
    await expect(m.d.atenderPedido(m.db, forn, p.id)).rejects.toThrow(/já atendido/);
    // guia de transferência: lista o que saiu por lote, para as duas unidades; terceiros não veem
    const g = await m.d.guiaTransferenciaParaImpressao(m.db, forn, p.id);
    expect(g.saidas.map((x) => `${x.lote}:${x.quantidade}`)).toEqual(["A:5", "B:3"]);
    expect((await m.d.guiaTransferenciaParaImpressao(m.db, sol, p.id)).saidas).toHaveLength(2);
    await expect(m.d.guiaTransferenciaParaImpressao(m.db, { ...forn, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, p.id)).rejects.toThrow(/não encontrado/);
  });
  it("atende parcialmente quando falta estoque e recusa quando não há nada", async () => {
    const p = await m.d.solicitarPedido(m.db, sol, { fornecedorId: forn.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 50 }] });
    expect((await m.d.atenderPedido(m.db, forn, p.id)).status).toBe("ATENDIDO_PARCIAL");
    expect(await saldoLote(forn.estabelecimentoId)).toBe(0);
    const p2 = await m.d.solicitarPedido(m.db, sol, { fornecedorId: forn.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 1 }] });
    await expect(m.d.atenderPedido(m.db, forn, p2.id)).rejects.toThrow(/Nenhum item disponível/);
    const [de] = await m.db.select().from(m.s.pedidoDistribuicao).where(eq(m.s.pedidoDistribuicao.id, p2.id));
    expect(de.status).toBe("SOLICITADO"); // a falha desfez a mudança de status
    expect(await saldoLote(sol.estabelecimentoId) + (await saldoLote(forn.estabelecimentoId))).toBe(15);
  });
  it("só o solicitante cancela, só o fornecedor atende, e valida o pedido", async () => {
    const p = await m.d.solicitarPedido(m.db, sol, { fornecedorId: forn.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 1 }] });
    await expect(m.d.cancelarPedido(m.db, forn, p.id)).rejects.toThrow();
    await expect(m.d.atenderPedido(m.db, sol, p.id)).rejects.toThrow();
    expect((await m.d.cancelarPedido(m.db, sol, p.id)).status).toBe("CANCELADO");
    await expect(m.d.solicitarPedido(m.db, sol, { fornecedorId: sol.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 1 }] })).rejects.toThrow(/outra unidade/);
    await expect(m.d.solicitarPedido(m.db, sol, { fornecedorId: forn.estabelecimentoId, itens: [] })).rejects.toThrow();
    await expect(m.d.solicitarPedido(m.db, sol, { fornecedorId: forn.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 0 }] })).rejects.toThrow();
    await expect(m.d.solicitarPedido(m.db, { ...sol, perfil: "RECEPCAO" as never }, { fornecedorId: forn.estabelecimentoId, itens: [{ produtoId: prod, quantidade: 1 }] })).rejects.toThrow(/Acesso negado/);
    const lista = await m.d.pedidosDaUnidade(m.db, sol);
    expect(lista.length).toBeGreaterThanOrEqual(3);
  });
});
