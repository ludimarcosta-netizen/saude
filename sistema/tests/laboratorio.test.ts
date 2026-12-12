import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const LAB = "0202010015"; // CLEARANCE OSMOLAR (grupo 02.02)

describe("laboratório: pedido, coleta e resultado (PostgreSQL real, SIGTAP real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; l: typeof import("@/server/laboratorio") };
  let pac = ""; let id = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, l: await import("@/server/laboratorio") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Exame ${suf}`, nascimento: "1975-05-05", sexo: "M" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("pede exame com o nome da SIGTAP e coloca na fila", async () => {
    const e = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    id = e.id;
    expect(e.status).toBe("SOLICITADO");
    expect(e.nomeExame).toBe("CLEARANCE OSMOLAR");
    expect((await m.l.listarExames(m.db, ator, { pendentes: true })).some((x) => x.e.id === id)).toBe(true);
  });

  it("não aceita resultado sem coleta; depois da coleta aceita uma vez só", async () => {
    await expect(m.l.lancarResultado(m.db, ator, id, { resultado: "100" })).rejects.toThrow(/sem coleta/);
    await m.l.registrarColeta(m.db, ator, id);
    await expect(m.l.registrarColeta(m.db, ator, id)).rejects.toThrow(/já coletado/);
    const r = await m.l.lancarResultado(m.db, ator, id, { resultado: "100", unidade: "mL/min", referencia: "90-120" });
    expect(r.status).toBe("RESULTADO");
    await expect(m.l.lancarResultado(m.db, ator, id, { resultado: "999" })).rejects.toThrow(/já lançado|sem coleta/);
    expect((await m.l.listarExames(m.db, ator, { pendentes: true })).some((x) => x.e.id === id)).toBe(false);
  });

  it("entrega o resultado uma vez, cancela pedido sem resultado e resume o dia", async () => {
    await m.l.entregarResultado(m.db, ator, id);
    await expect(m.l.entregarResultado(m.db, ator, id)).rejects.toThrow(/já entregue/);
    const e2 = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    await m.l.registrarColeta(m.db, ator, e2.id, "SANGUE");
    await expect(m.l.cancelarExame(m.db, ator, e2.id, "x")).rejects.toThrow(/motivo/i);
    const c = await m.l.cancelarExame(m.db, ator, e2.id, "paciente não compareceu");
    expect([c.status, c.material, c.motivoCancelamento]).toEqual(["CANCELADO", "SANGUE", "paciente não compareceu"]);
    await expect(m.l.cancelarExame(m.db, ator, id, "tarde demais")).rejects.toThrow(/já com resultado/);
    await expect(m.l.lancarResultado(m.db, ator, e2.id, { resultado: "1" })).rejects.toThrow();
    const e3 = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const g = (await m.l.exameDoDia(m.db, ator, hoje)).find((x) => x.cidadaoId === pac)!;
    expect([g.total, g.realizados, g.cancelados, g.faltantes]).toEqual([3, 1, 1, 1]);
    expect(e3.status).toBe("SOLICITADO");
    expect((await m.l.listarExames(m.db, ator, { aEntregar: true })).some((x) => x.e.id === id)).toBe(false);
  });

  it("rejeita procedimento fora do grupo laboratorial, inexistente e perfis sem permissão", async () => {
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0301010072" })).rejects.toThrow(/laboratorial/);
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0202999999" })).rejects.toThrow(/SIGTAP/);
    await expect(m.l.solicitarExame(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, procedimento: LAB })).rejects.toThrow(/Acesso negado/);
    await expect(m.l.lancarResultado(m.db, { ...ator, perfil: "MEDICO" }, id, { resultado: "1" })).rejects.toThrow();
  });
  it("requisição lista só pedidos pendentes e laudo só sai com resultado liberado", async () => {
    const novo = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    const req = await m.l.requisicaoParaImpressao(m.db, ator, pac);
    expect(req.itens.some(({ e }) => e.id === novo.id)).toBe(true);
    expect(req.itens.every(({ e }) => e.status === "SOLICITADO" || e.status === "COLETADO")).toBe(true);
    await expect(m.l.laudoParaImpressao(m.db, ator, novo.id)).rejects.toThrow(/sem resultado/);
    const laudo = await m.l.laudoParaImpressao(m.db, ator, id);
    expect([laudo.e.resultado, laudo.liberou !== null]).toEqual(["100", true]);
  });
});
