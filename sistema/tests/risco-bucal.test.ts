import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("estratificação de risco em saúde bucal (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; r: typeof import("@/server/risco-bucal") };
  let adulto = "", crianca = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, r: await import("@/server/risco-bucal") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    adulto = (await cid.criarCidadao(db, ator, { nome: `Bucal Adulto ${suf}`, nascimento: "1980-01-01", sexo: "F" } as never)).id;
    crianca = (await cid.criarCidadao(db, ator, { nome: `Bucal Crianca ${suf}`, nascimento: "2023-01-01", sexo: "M" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("cortes observados no SIGSS: baixo até 5, médio até 14, alto de 15 (criança: de 13)", () => {
    const c = (n: number) => ({ condicao_cronica: Math.min(n, 3), gengivite: Math.max(0, Math.min(n - 3, 3)), biofilme_visivel: Math.max(0, Math.min(n - 6, 3)), lesao_carie_ativa: Math.max(0, Math.min(n - 9, 3)), renda_familiar: Math.max(0, Math.min(n - 12, 3)), escova_dental: Math.max(0, n - 15) });
    expect(m.r.classificarRiscoBucal(c(5), false)).toEqual({ pontos: 5, risco: "BAIXO" });
    expect(m.r.classificarRiscoBucal(c(6), false).risco).toBe("MEDIO");
    expect(m.r.classificarRiscoBucal(c(14), false).risco).toBe("MEDIO");
    expect(m.r.classificarRiscoBucal(c(15), false).risco).toBe("ALTO");
    expect(m.r.classificarRiscoBucal(c(13), true).risco).toBe("ALTO");
  });
  it("registra com total calculado no servidor, valida critérios e permissão", async () => {
    const r = await m.r.registrarRiscoBucal(m.db, ator, { cidadaoId: adulto, criterios: { gengivite: 2, usa_fio_dental: 2, renda_familiar: 2 } });
    expect([r.pontos, r.risco, r.crianca]).toEqual([6, "MEDIO", false]);
    const k = await m.r.registrarRiscoBucal(m.db, ator, { cidadaoId: crianca, criterios: { lesao_carie_ativa: 3, gengivite: 2, biofilme_visivel: 2, renda_familiar: 2, usa_fio_dental: 2, escova_dental: 2 } });
    expect([k.pontos, k.risco, k.crianca]).toEqual([13, "ALTO", true]);
    await expect(m.r.registrarRiscoBucal(m.db, ator, { cidadaoId: adulto, criterios: { inventado: 1 } })).rejects.toThrow();
    await expect(m.r.registrarRiscoBucal(m.db, ator, { cidadaoId: adulto, criterios: { gengivite: 9 } })).rejects.toThrow();
    await expect(m.r.registrarRiscoBucal(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: adulto, criterios: {} })).rejects.toThrow(/negado/);
    expect(await m.r.riscosBucaisDoCidadao(m.db, ator, adulto)).toHaveLength(1);
  });
});
