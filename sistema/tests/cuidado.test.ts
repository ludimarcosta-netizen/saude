import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("plano de cuidados e acompanhamento de puericultura (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; c: typeof import("@/server/cuidado") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, c: await import("@/server/cuidado") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Cuidado ${suf}`, nascimento: "2025-01-01", sexo: "F" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra e encerra o plano de cuidados; recusa início no futuro e perfil sem permissão", async () => {
    const p = await m.c.registrarPlanoCuidados(m.db, ator, { cidadaoId: pac, adesaoTerapeutica: "Boa", consideracoes: "Retorno em 30 dias" } as never);
    expect([p.adesaoTerapeutica, p.fimEm]).toEqual(["Boa", null]);
    await expect(m.c.registrarPlanoCuidados(m.db, ator, { cidadaoId: pac, inicioEm: "2999-01-01" } as never)).rejects.toThrow(/futuro/);
    await expect(m.c.registrarPlanoCuidados(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac } as never)).rejects.toThrow(/negado/);
    await m.c.encerrarPlanoCuidados(m.db, ator, p.id);
    await expect(m.c.encerrarPlanoCuidados(m.db, ator, p.id)).rejects.toThrow(/já encerrado/);
    expect((await m.c.planosDoCidadao(m.db, ator, pac))[0].fimEm).not.toBeNull();
  });
  it("puericultura: um acompanhamento aberto por vez; encerrar libera novo", async () => {
    const a = await m.c.iniciarAcompanhamento(m.db, ator, pac, "PUERICULTURA");
    await expect(m.c.iniciarAcompanhamento(m.db, ator, pac, "PUERICULTURA")).rejects.toThrow(/em aberto/);
    await expect(m.c.iniciarAcompanhamento(m.db, ator, pac, "OUTRO")).rejects.toThrow();
    await m.c.encerrarAcompanhamento(m.db, ator, a.id);
    await expect(m.c.iniciarAcompanhamento(m.db, ator, pac, "PUERICULTURA")).resolves.toBeTruthy();
    expect(await m.c.acompanhamentosDoCidadao(m.db, ator, pac)).toHaveLength(2);
  });
});
