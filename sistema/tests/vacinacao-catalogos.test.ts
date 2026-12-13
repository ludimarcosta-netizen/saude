import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
class Desfazer extends Error {}
const dia = (d: number) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

describe("catálogos da vacinação e conferência de códigos (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); v: typeof import("@/server/vacinacao"); c: typeof import("@/server/cidadao") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, v: await import("@/server/vacinacao"), c: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("conferirCodigos: recusa código fora do catálogo; catálogo ausente ou vazio não valida; vazio não é conferido", () => {
    const cat = { imunobiologico: new Set(["33"]), dose: new Set(["D1", "D2"]), estrategia: new Set<string>() };
    expect(() => m.v.conferirCodigos({ imunobiologico: "33", dose: "D1", estrategia: "qualquer" }, cat)).not.toThrow();
    expect(() => m.v.conferirCodigos({ imunobiologico: "99" }, cat)).toThrow(/Imunobiológico "99" não consta/);
    expect(() => m.v.conferirCodigos({ dose: "D9" }, cat)).toThrow(/Dose "D9" não consta/);
    expect(() => m.v.conferirCodigos({ fabricante: "123", localAplicacao: "" }, cat)).not.toThrow(); // sem catálogo de fabricante
    expect(() => m.v.conferirCodigos({ imunobiologico: "  33 " }, cat)).not.toThrow();
  });

  it("com catálogos carregados: lista só lotes ativos e na validade; recusa código desconhecido e aceita o conhecido (tudo desfeito no fim)", async () => {
    const cod = `T${suf}`.slice(0, 12);
    try {
      await m.db.transaction(async (tx) => {
        const db = tx as unknown as typeof m.db;
        await db.insert(m.s.pniImunobiologico).values({ codigo: cod, nome: `Vacina teste ${suf}`, sigla: "VT" });
        await db.insert(m.s.pniDose).values({ codigo: `D${suf}`.slice(0, 8), descricao: "Dose de teste" });
        await db.insert(m.s.pniProdutor).values({ codigo: `P${suf}`.slice(0, 8), nome: "Fabricante teste" });
        await db.insert(m.s.pniLote).values([
          { imunobiologico: cod, lote: "OK1", validade: dia(100), produtorCodigo: `P${suf}`.slice(0, 8), ativo: true },
          { imunobiologico: cod, lote: "VENCIDO", validade: dia(-5), ativo: true },
          { imunobiologico: cod, lote: "INATIVO", validade: dia(100), ativo: false },
          { imunobiologico: cod, lote: "SEMVAL", validade: null, ativo: true },
        ]);
        const cat = await m.v.catalogosVacina(db, ator, dia(0));
        expect(cat.lotes.filter((l) => l.imunobiologico === cod).map((l) => l.lote).sort()).toEqual(["OK1", "SEMVAL"]);
        expect(cat.imunobiologicos.some((i) => i.codigo === cod)).toBe(true);
        await expect(m.v.catalogosVacina(db, { ...ator, perfil: "FATURAMENTO" as const }, dia(0))).rejects.toThrow(/negado/);

        const pac = await m.c.criarCidadao(db, ator, { nome: `Vacina Catalogo ${suf}`, nascimento: "1980-01-01", sexo: "F" });
        const base = { cidadaoId: pac.id, imunobiologico: cod, dose: `D${suf}`.slice(0, 8), lote: "OK1", aplicadaEm: dia(-1) };
        await expect(m.v.registrarVacina(db, ator, { ...base, imunobiologico: "ZZ99" })).rejects.toThrow(/Imunobiológico "ZZ99" não consta/);
        await expect(m.v.registrarVacina(db, ator, { ...base, dose: "NAO" })).rejects.toThrow(/Dose "NAO" não consta/);
        await expect(m.v.registrarVacina(db, ator, { ...base, fabricante: "00000" })).rejects.toThrow(/Fabricante "00000" não consta/);
        const ok = await m.v.registrarVacina(db, ator, { ...base, fabricante: `P${suf}`.slice(0, 8) });
        expect(ok.dose.imunobiologico).toBe(cod);
        throw new Desfazer();
      });
    } catch (e) { if (!(e instanceof Desfazer)) throw e; }
    expect((await m.db.select().from(m.s.pniImunobiologico).where(eq(m.s.pniImunobiologico.codigo, `T${suf}`.slice(0, 12)))).length).toBe(0);
  });
});
