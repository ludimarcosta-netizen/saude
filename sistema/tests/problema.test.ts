import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("lista de problemas e condições (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; p: typeof import("@/server/problema") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, p: await import("@/server/problema") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Problema ${suf}`, nascimento: "1960-06-06", sexo: "M" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra com CID normalizado, valida códigos e datas", async () => {
    const p = await m.p.registrarProblema(m.db, ator, { cidadaoId: pac, descricao: "Hipertensão arterial", cid10: "i109", ciap: "k86", inicioEm: "2020-01-01" } as never);
    expect([p.cid10, p.ciap, p.situacao, p.fimEm]).toEqual(["I10.9", "K86", "ATIVO", null]);
    await expect(m.p.registrarProblema(m.db, ator, { cidadaoId: pac, descricao: "xx" } as never)).rejects.toThrow(/Descreva/);
    await expect(m.p.registrarProblema(m.db, ator, { cidadaoId: pac, descricao: "Diabetes", cid10: "99" } as never)).rejects.toThrow(/CID/);
    await expect(m.p.registrarProblema(m.db, ator, { cidadaoId: pac, descricao: "Diabetes", inicioEm: "2999-01-01" } as never)).rejects.toThrow(/futuro/);
  });
  it("resolve, reabre e lista ativos antes dos resolvidos; perfil sem permissão não altera", async () => {
    const [p] = await m.p.problemasDoCidadao(m.db, ator, pac);
    await m.p.mudarSituacaoProblema(m.db, ator, p.id, "RESOLVIDO");
    expect((await m.p.problemasDoCidadao(m.db, ator, pac))[0].fimEm).not.toBeNull();
    await expect(m.p.mudarSituacaoProblema(m.db, ator, p.id, "RESOLVIDO")).rejects.toThrow(/já está/);
    await m.p.mudarSituacaoProblema(m.db, ator, p.id, "ATIVO");
    expect((await m.p.problemasDoCidadao(m.db, ator, pac))[0]).toMatchObject({ situacao: "ATIVO", fimEm: null });
    await expect(m.p.mudarSituacaoProblema(m.db, { ...ator, perfil: "RECEPCAO" }, p.id, "LATENTE")).rejects.toThrow(/negado/);
  });
});
