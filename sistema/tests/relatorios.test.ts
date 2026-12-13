import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

describe("relatórios: consultas, exames e controlados (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; r: typeof import("@/server/relatorios"); e: typeof import("@/server/estoque"); l: typeof import("@/server/laboratorio") };
  let pac = ""; let prod = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, r: await import("@/server/relatorios"), e: await import("@/server/estoque"), l: await import("@/server/laboratorio") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Relatorio ${suf}`, nascimento: "1970-01-01", sexo: "F" } as never)).id;
    prod = (await m.e.criarProduto(db, ator, { nome: `Clonazepam ${suf}`, unidade: "CP", controlado: true })).id;
    await m.e.registrarEntrada(db, ator, { produtoId: prod, lote: "C1", validade: "2030-01-01", quantidade: 10 });
    await m.e.dispensar(db, ator, { produtoId: prod, cidadaoId: pac, quantidade: 2, prescritorId: u.id });
    await m.l.solicitarExame(db, ator, { cidadaoId: pac, procedimento: "0202010015" });
    await db.insert(s.atendimento).values({ cidadaoId: pac, profissionalId: u.id, estabelecimentoId: a.estabelecimentoId, status: "FINALIZADO", finalizadoEm: new Date(), avaliacao: "x", plano: "y" } as never);
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("consultas por profissional somam o total do período", async () => {
    const r = await m.r.relatorioConsultas(m.db, ator, { de: hoje, ate: hoje });
    expect(r.total).toBeGreaterThanOrEqual(1);
    expect(r.porProfissional.reduce((a, x) => a + x.total, 0)).toBe(r.total);
    await expect(m.r.relatorioConsultas(m.db, ator, { de: "2026-12-10", ate: "2026-12-01" })).rejects.toThrow(/invertido/);
  });
  it("exames por situação; controlados trazem lote, paciente e responsável", async () => {
    const e = await m.r.relatorioExames(m.db, ator, { de: hoje, ate: hoje });
    expect(e.porSituacao.some((x) => x.situacao === "SOLICITADO")).toBe(true);
    const c = (await m.r.relatorioControlados(m.db, ator, { de: hoje, ate: hoje })).filter((x) => x.produto === `Clonazepam ${suf}`);
    expect(c.map((x) => [x.tipo, x.quantidade, x.lote, x.paciente?.startsWith("Relatorio") ?? false])).toEqual([["ENTRADA", 10, "C1", false], ["DISPENSACAO", 2, "C1", true]]);
    await expect(m.r.relatorioControlados(m.db, { ...ator, perfil: "RECEPCAO" }, { de: hoje, ate: hoje })).rejects.toThrow(/negado/);
  });
  it("termo de abertura/encerramento lista o saldo dos controlados e valida o tipo", async () => {
    const t = await m.r.termoControlados(m.db, ator, "ENCERRAMENTO");
    expect(t.tipo).toBe("ENCERRAMENTO");
    expect(t.itens.every((x) => Number.isInteger(x.saldo))).toBe(true);
    expect(t.responsavel.nome.length).toBeGreaterThan(0);
    await expect(m.r.termoControlados(m.db, ator, "XX")).rejects.toThrow();
  });
  it("relatório de vacinas agrupa por imunobiológico e dose e rejeita período invertido", async () => {
    const r = await m.r.relatorioVacinas(m.db, ator, { de: "2000-01-01", ate: "2099-12-31" });
    expect(r.doses.reduce((a, x) => a + x.total, 0)).toBeGreaterThanOrEqual(r.pessoas);
    await expect(m.r.relatorioVacinas(m.db, ator, { de: "2026-02-01", ate: "2026-01-01" })).rejects.toThrow(/invertido/);
  });
  it("consumo médio mensal: soma dispensação no período, divide pelos meses e calcula a cobertura com o saldo válido", async () => {
    const { db } = m;
    const sc = await import("@/db/schema");
    const pr = (await m.e.criarProduto(db, ator, { nome: `Consumo ${suf}`, unidade: "CP" })).id;
    await m.e.registrarEntrada(db, ator, { produtoId: pr, lote: "K1", validade: "2030-01-01", quantidade: 100 });
    await m.e.dispensar(db, ator, { produtoId: pr, cidadaoId: pac, quantidade: 12 });
    const r = await m.r.relatorioConsumoMedio(db, ator, 3);
    const x = r.linhas.find((l) => l.produtoId === pr)!;
    expect(x).toMatchObject({ dispensado: 12, transferido: 0, total: 12, mediaMensal: 4, saldo: 88, coberturaMeses: 22 });
    const um = (await m.r.relatorioConsumoMedio(db, ator, "1")).linhas.find((l) => l.produtoId === pr)!;
    expect(um).toMatchObject({ mediaMensal: 12, coberturaMeses: 7.3 });
    // saída antiga (fora da janela) não conta
    const [lote] = await db.select().from(sc.loteEstoque).where(eq(sc.loteEstoque.produtoId, pr));
    await db.update(sc.movimentacaoEstoque).set({ em: new Date(Date.now() - 200 * 86400000) }).where(eq(sc.movimentacaoEstoque.loteId, lote.id));
    expect((await m.r.relatorioConsumoMedio(db, ator, 3)).linhas.find((l) => l.produtoId === pr)).toBeUndefined();
    expect((await m.r.relatorioConsumoMedio(db, ator, 12)).linhas.find((l) => l.produtoId === pr)).toMatchObject({ total: 12 });
    await expect(m.r.relatorioConsumoMedio(db, ator, 0)).rejects.toThrow();
    await expect(m.r.relatorioConsumoMedio(db, ator, 25)).rejects.toThrow();
    await expect(m.r.relatorioConsumoMedio(db, { ...ator, perfil: "RECEPCAO" }, 3)).rejects.toThrow(/negado/);
  });
});
