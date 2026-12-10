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

  it("rejeita procedimento fora do grupo laboratorial, inexistente e perfis sem permissão", async () => {
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0301010072" })).rejects.toThrow(/laboratorial/);
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0202999999" })).rejects.toThrow(/SIGTAP/);
    await expect(m.l.solicitarExame(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, procedimento: LAB })).rejects.toThrow(/Acesso negado/);
    await expect(m.l.lancarResultado(m.db, { ...ator, perfil: "MEDICO" }, id, { resultado: "1" })).rejects.toThrow();
  });
});
