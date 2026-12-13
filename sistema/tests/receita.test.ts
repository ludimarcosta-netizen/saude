import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);

describe("receita ambulatorial (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; r: typeof import("@/server/receita"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, r: await import("@/server/receita"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Receita Teste ${suf}`, nascimento: "1970-03-03", sexo: "M", cns: cns("89807" + "77" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("emite receita com vários itens e lista", async () => {
    const r = await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [{ medicamento: "Dipirona", concentracao: "500 mg", posologia: "1 cp a cada 6 h", viaAdministracao: "Oral", frequenciaDuracao: "6/6 h por 5 dias", quantidade: 20 }, { medicamento: "Omeprazol", posologia: "1 cp em jejum", quantidade: 30 }] });
    expect(r.validadeDias).toBe(30);
    const l = await m.r.receitasDoCidadao(m.db, ator, pac);
    expect(l).toHaveLength(1);
    expect(l[0].itens.map((i) => i.medicamento).sort()).toEqual(["Dipirona", "Omeprazol"]);
    expect(l[0].itens.find((i) => i.medicamento === "Dipirona")).toMatchObject({ viaAdministracao: "Oral", frequenciaDuracao: "6/6 h por 5 dias" });
  });
  it("tipo da receita: automático (comum; controle especial se houver produto controlado), explícito e inválido; as vias vêm do tipo", async () => {
    const { TIPOS_RECEITA } = await import("@/lib/domain/tipos-receita");
    const schema = await import("@/db/schema");
    const [ctrl] = await m.db.insert(schema.produto).values({ nome: `Controlado Receita ${suf}`, unidade: "CP", controlado: true }).returning();
    const item = { medicamento: "Dipirona", posologia: "1 cp", quantidade: 1 };
    expect((await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [item] })).tipo).toBe("COMUM");
    expect((await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [{ ...item, medicamento: `Controlado Receita ${suf}` }] })).tipo).toBe("CONTROLE_ESPECIAL");
    expect((await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, tipo: "ANTIMICROBIANO", itens: [item] })).tipo).toBe("ANTIMICROBIANO");
    expect((await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, tipo: "COMUM", itens: [{ ...item, produtoId: ctrl.id }] })).tipo).toBe("COMUM"); // escolha explícita vale
    expect((await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, tipo: "" as never, itens: [item] })).tipo).toBe("COMUM");
    await expect(m.r.emitirReceita(m.db, ator, { cidadaoId: pac, tipo: "INVENTADO" as never, itens: [item] })).rejects.toThrow();
    expect(Object.fromEntries(Object.entries(TIPOS_RECEITA).map(([k, t]) => [k, t.vias]))).toEqual({ COMUM: 1, ESPECIAL: 1, "2_VIAS": 2, FORMULARIO_AMARELA: 2, CONTROLE_ESPECIAL: 2, ANTIMICROBIANO: 2, OUTRO: 1 });
    expect(Object.entries(TIPOS_RECEITA).filter(([, t]) => t.identificaComprador).map(([k]) => k).sort()).toEqual(["ANTIMICROBIANO", "CONTROLE_ESPECIAL", "FORMULARIO_AMARELA"]);
  });
  it("rejeita receita sem itens, quantidade zero e perfil sem permissão", async () => {
    await expect(m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [] })).rejects.toThrow();
    await expect(m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [{ medicamento: "X1", posologia: "dia", quantidade: 0 }] })).rejects.toThrow();
    await expect(m.r.emitirReceita(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, itens: [{ medicamento: "Dipirona", posologia: "dia", quantidade: 1 }] })).rejects.toThrow(/Acesso negado/);
  });
  it("liga o item ao estoque pelo nome exato (sem diferenciar maiúsculas) e mantém texto livre quando não há produto", async () => {
    const schema = await import("@/db/schema");
    const nome = `Medicamento Vinculo ${suf}`;
    const [prod] = await m.db.insert(schema.produto).values({ nome, unidade: "CP" }).returning();
    const r = await m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [
      { medicamento: nome.toUpperCase(), posologia: "1 cp 8/8h", quantidade: 10 },
      { medicamento: `Sem cadastro ${suf}`, posologia: "1 cp 8/8h", quantidade: 5 },
    ] } as never);
    const itens = await m.db.select().from(schema.receitaItem).where(eq(schema.receitaItem.receitaId, r.id));
    expect(itens.find((i) => i.medicamento.startsWith("MEDICAMENTO"))?.produtoId).toBe(prod.id);
    expect(itens.find((i) => i.medicamento.startsWith("Sem cadastro"))?.produtoId).toBeNull();
    expect(await m.r.nomesDeProdutos(m.db, ator)).toContain(nome);
    await expect(m.r.emitirReceita(m.db, ator, { cidadaoId: pac, itens: [{ medicamento: "X Y", posologia: "1 cp", quantidade: 1, produtoId: crypto.randomUUID() }] } as never)).rejects.toThrow(/não existe/);
  });
  it("dados de impressão trazem itens, prescritor e unidade; outra unidade não vê", async () => {
    const [{ r }] = await m.r.receitasDoCidadao(m.db, ator, pac);
    const x = await m.r.receitaParaImpressao(m.db, ator, r.id);
    expect([x.itens.length >= 1, x.profissional.length > 0, x.unidade.length > 0]).toEqual([true, true, true]);
    await expect(m.r.receitaParaImpressao(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, r.id)).rejects.toThrow(/não encontrada/);
  });
});
