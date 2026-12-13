import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("catálogo CID-10 e CIAP-2 (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/catalogo-diagnostico") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/catalogo-diagnostico") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    // catálogo mínimo e estável para o teste (a base de teste pode não ter o catálogo completo)
    await db.insert(s.cid10).values([{ codigo: "J18", descricao: "PNEUMONIA POR ORGANISMO NÃO ESPECIFICADO" }, { codigo: "J189", descricao: "PNEUMONIA NÃO ESPECIFICADA" }, { codigo: "A90", descricao: "DENGUE [DENGUE CLÁSSICO]" }, { codigo: "I10", descricao: "HIPERTENSÃO ESSENCIAL (PRIMÁRIA)" }]).onConflictDoNothing();
    await db.insert(s.ciap2).values([{ codigo: "K86", titulo: "HIPERTENSÃO SEM COMPLICAÇÕES", componente: "7", cid: "I10" }]).onConflictDoNothing();
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("busca CID por código (com ou sem ponto, prefixo) e por trecho da descrição, categorias antes das subcategorias", async () => {
    const j18 = (await m.c.buscarCid(m.db, ator, "j18")).map((x) => x.codigo);
    expect(j18[0]).toBe("J18"); expect(j18).toContain("J18.9"); // a categoria vem antes das subcategorias
    expect((await m.c.buscarCid(m.db, ator, "J18.9"))[0]).toEqual({ codigo: "J18.9", descricao: "PNEUMONIA NÃO ESPECIFICADA" });
    expect((await m.c.buscarCid(m.db, ator, "J189"))[0].codigo).toBe("J18.9");
    expect((await m.c.buscarCid(m.db, ator, "dengue")).map((x) => x.codigo)).toContain("A90");
    expect((await m.c.buscarCid(m.db, ator, "hipertens")).map((x) => x.codigo)).toContain("I10");
    expect(await m.c.buscarCid(m.db, ator, "j")).toEqual([]); // menos de 2 caracteres
    expect(await m.c.buscarCid(m.db, ator, "zzzzzz-inexistente")).toEqual([]);
    expect((await m.c.buscarCid(m.db, ator, "%_")).length).toBeLessThanOrEqual(20); // curingas não viram "tudo"
    await expect(m.c.buscarCid(m.db, ator, "x".repeat(61))).rejects.toThrow();
    await expect(m.c.buscarCid(m.db, { ...ator, perfil: "FATURAMENTO" as const }, "j18")).rejects.toThrow(/negado/);
  });
  it("busca CIAP por código ou título e devolve o CID correspondente", async () => {
    expect((await m.c.buscarCiap(m.db, ator, "k86"))[0]).toMatchObject({ codigo: "K86", cid: "I10" });
    expect((await m.c.buscarCiap(m.db, ator, "sem complicações")).map((x) => x.codigo)).toContain("K86");
  });
  it("nome do diagnóstico para impressão aceita código com ou sem ponto e ignora o desconhecido", async () => {
    const mapa = await m.c.descricoesCid(m.db, ["J18.9", "I10", null, undefined, "Z999999"]);
    expect(m.c.nomeCid(mapa, "J18.9")).toBe("PNEUMONIA NÃO ESPECIFICADA");
    expect(m.c.nomeCid(mapa, "J189")).toBe("PNEUMONIA NÃO ESPECIFICADA");
    expect(m.c.nomeCid(mapa, "i10")).toBe("HIPERTENSÃO ESSENCIAL (PRIMÁRIA)");
    expect(m.c.nomeCid(mapa, "Z99.9")).toBe("");
    expect(m.c.nomeCid(mapa, null)).toBe("");
    expect((await m.c.descricoesCid(m.db, [])).size).toBe(0);
    expect(m.c.formatarCid("J189")).toBe("J18.9"); expect(m.c.formatarCid("A90")).toBe("A90");
  });
  it("as impressões trazem o nome do CID (laudo de APAC)", async () => {
    const cid = await import("@/server/cidadao"), apac = await import("@/server/laudo-apac");
    const p = (await cid.criarCidadao(m.db, ator, { nome: `Catalogo CID ${Date.now()}`, nascimento: "1980-01-01", sexo: "M" } as never)).id;
    const l = await apac.registrarLaudoApac(m.db, ator, { cidadaoId: p, procedimentoPrincipal: "0202020380", cidPrincipal: "J18.9" });
    const imp = await apac.laudoApacParaImpressao(m.db, ator, l.id);
    expect(m.c.nomeCid(imp.cidNomes, imp.l.cidPrincipal)).toBe("PNEUMONIA NÃO ESPECIFICADA");
  });
});
