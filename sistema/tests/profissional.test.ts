import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("profissionais: CNS e CBO (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; p: typeof import("@/server/profissional"); schema: typeof import("@/db/schema") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, p: await import("@/server/profissional"), schema };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("lista, valida e grava CBO; recusa CBO e CNS inválidos e perfil sem permissão", async () => {
    const lista = await m.p.profissionaisDaUnidade(m.db, ator);
    const alvo = lista.find((u) => u.id === ator.usuarioId)!;
    expect(alvo).toBeTruthy();
    const antes = { cns: alvo.cns ?? "", cbo: alvo.cbo ?? "" };
    await expect(m.p.atualizarProfissional(m.db, ator, alvo.id, { cbo: "12AB" })).rejects.toThrow();
    await expect(m.p.atualizarProfissional(m.db, ator, alvo.id, { cns: "123" })).rejects.toThrow();
    await expect(m.p.atualizarProfissional(m.db, { ...ator, perfil: "RECEPCAO" }, alvo.id, { cbo: "225125" })).rejects.toThrow();
    await expect(m.p.atualizarProfissional(m.db, { ...ator, estabelecimentoId: crypto.randomUUID() }, alvo.id, { cbo: "225125" })).rejects.toThrow();
    await m.p.atualizarProfissional(m.db, ator, alvo.id, { cns: antes.cns, cbo: "225125" });
    const [d] = await m.db.select({ cbo: m.schema.usuario.cbo }).from(m.schema.usuario).where(eq(m.schema.usuario.id, alvo.id));
    expect(d.cbo).toBe("225125");
    await m.p.atualizarProfissional(m.db, ator, alvo.id, antes);
  });
});
