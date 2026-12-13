import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("cartão de identificação do usuário (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/cidadao") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("entrega os dados do cartão, audita a leitura e recusa inativo e inexistente", async () => {
    const p = await m.c.criarCidadao(m.db, ator, { nome: `Cartao ${suf}`, nascimento: "1975-05-05", sexo: "F", nomeMae: "Mae Teste" } as never);
    const x = await m.c.cartaoParaImpressao(m.db, ator, p.id);
    expect(x).toMatchObject({ nome: `Cartao ${suf}`, nascimento: "1975-05-05", nomeMae: "Mae Teste" });
    expect(x.unidade.length).toBeGreaterThan(0);
    const log = await m.db.select().from(m.s.auditLog).where(eq(m.s.auditLog.entidadeId, p.id));
    expect(log.some((l) => l.acao === "LEITURA")).toBe(true);
    await m.db.update(m.s.cidadao).set({ ativo: false }).where(eq(m.s.cidadao.id, p.id));
    await expect(m.c.cartaoParaImpressao(m.db, ator, p.id)).rejects.toThrow(/inativo/);
    await expect(m.c.cartaoParaImpressao(m.db, ator, "a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6")).rejects.toThrow(/não encontrado/);
  });
});
