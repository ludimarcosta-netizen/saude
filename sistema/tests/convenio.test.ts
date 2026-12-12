import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("cadastro de convênios (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; c: typeof import("@/server/convenio") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, c: await import("@/server/convenio") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("cadastra, recusa nome repetido (sem diferenciar maiúsculas), ANS inválido e perfil sem permissão", async () => {
    const c = await m.c.cadastrarConvenio(m.db, ator, { nome: `Convênio ${suf}`, codigoAns: "123456" });
    expect([c.ativo, c.codigoAns]).toEqual([true, "123456"]);
    await expect(m.c.cadastrarConvenio(m.db, ator, { nome: `CONVÊNIO ${suf}`.toLowerCase() })).rejects.toThrow(/Já existe/);
    await expect(m.c.cadastrarConvenio(m.db, ator, { nome: `Outro ${suf}`, codigoAns: "12" })).rejects.toThrow(/ANS/);
    await expect(m.c.cadastrarConvenio(m.db, { ...ator, perfil: "RECEPCAO" }, { nome: `X ${suf}` })).rejects.toThrow(/negado/);
  });
  it("inativa e reativa; inativos vão para o fim da lista", async () => {
    const c = (await m.c.listarConvenios(m.db, ator)).find((x) => x.nome === `Convênio ${suf}`)!;
    await m.c.alternarConvenio(m.db, ator, c.id);
    const l = await m.c.listarConvenios(m.db, ator);
    expect(l.find((x) => x.id === c.id)?.ativo).toBe(false);
    expect(l.findIndex((x) => x.id === c.id)).toBeGreaterThan(l.findIndex((x) => x.ativo === false) - 1);
    await m.c.alternarConvenio(m.db, ator, c.id);
    expect((await m.c.listarConvenios(m.db, ator)).find((x) => x.id === c.id)?.ativo).toBe(true);
  });
});
