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

  it("regras vacinais no registro: aprazamento automático, respeita o aprazamento informado e só AVISA (dose não prevista, intervalo mínimo, incompatibilidade), sem bloquear", async () => {
    const im1 = `R1${suf}`.slice(0, 12), im2 = `R2${suf}`.slice(0, 12), d1 = `A${suf}`.slice(0, 8), d2 = `B${suf}`.slice(0, 8), d9 = `C${suf}`.slice(0, 8);
    try {
      await m.db.transaction(async (tx) => {
        const db = tx as unknown as typeof m.db;
        await db.insert(m.s.pniImunobiologico).values([{ codigo: im1, nome: `Vacina R1 ${suf}` }, { codigo: im2, nome: `Vacina R2 ${suf}` }]);
        await db.insert(m.s.pniDose).values([{ codigo: d1, descricao: "1ª" }, { codigo: d2, descricao: "2ª" }, { codigo: d9, descricao: "9ª" }]);
        await db.insert(m.s.pniFaixaEtaria).values({ id: 9000000 + (Number(suf) % 1000), descricao: "todas", iniAnos: 0, iniMeses: 0, iniDias: 0, fimAnos: 999, fimMeses: 12, fimDias: 30 });
        const faixaId = 9000000 + (Number(suf) % 1000);
        await db.insert(m.s.pniRegra).values([
          { imunobiologico: im1, dose: d1, faixaId, tipo: "E", diasAprazamento: 30, doseAprazamento: d2 },
          { imunobiologico: im1, dose: d2, faixaId, tipo: "E", minDiasDoseAnterior: 20 },
        ]);
        await db.insert(m.s.pniIncompatibilidade).values({ imunobiologico: im1, incompativel: im2, minDias: 30 });
        const pac = await m.c.criarCidadao(db, ator, { nome: `Vacina Regras ${suf}`, nascimento: "1980-01-01", sexo: "F" });
        const dose = (o: Record<string, unknown>) => m.v.registrarVacina(db, ator, { cidadaoId: pac.id, imunobiologico: im1, dose: d1, lote: "L1", aplicadaEm: "2026-03-01", ...o } as never);

        const a = await dose({});
        expect(a.aprazamentoAutomatico).toEqual({ data: "2026-03-31", dose: d2 });
        expect(a.dose.proximaDose).toBe("2026-03-31");
        expect(a.avisos).toEqual([]);
        const b = await dose({ aplicadaEm: "2026-03-02", proximaDose: "2026-06-01" }); // aprazamento informado vale
        expect(b.aprazamentoAutomatico).toBeNull(); expect(b.dose.proximaDose).toBe("2026-06-01");
        const c = await dose({ dose: d2, aplicadaEm: "2026-03-10" }); // 9 dias depois da D1 de 01/03... e 8 da de 02/03
        expect(c.avisos.join(" ")).toMatch(/Intervalo de 8 dia\(s\).*mínimo é 20/);
        expect(c.dose.id).toBeTruthy(); // registrou mesmo com aviso
        const d = await dose({ dose: d9, aplicadaEm: "2026-03-11" });
        expect(d.avisos.join(" ")).toMatch(new RegExp(`dose ${d9} não está prevista`));
        const e = await m.v.registrarVacina(db, ator, { cidadaoId: pac.id, imunobiologico: im2, dose: d1, lote: "L2", aplicadaEm: "2026-03-20" } as never);
        expect(e.avisos).toEqual([]); // im2 não tem regra própria nem incompatibilidade cadastrada no sentido im2 → im1
        const f = await m.v.registrarVacina(db, ator, { cidadaoId: pac.id, imunobiologico: im1, dose: d2, lote: "L3", aplicadaEm: "2026-03-25" } as never);
        expect(f.avisos.join(" ")).toMatch(/Incompatível com Vacina R2.*há 5 dia/);
        throw new Desfazer();
      });
    } catch (e) { if (!(e instanceof Desfazer)) throw e; }
  });

  it("turno, dose repetida e CID de indicação: gravam, normalizam e validam", async () => {
    try {
      await m.db.transaction(async (tx) => {
        const db = tx as unknown as typeof m.db;
        const pac = await m.c.criarCidadao(db, ator, { nome: `Vacina Turno ${suf}`, nascimento: "1980-01-01", sexo: "F" });
        const base = { cidadaoId: pac.id, imunobiologico: "33", dose: "D1", lote: "T1", aplicadaEm: dia(-1) };
        const a = await m.v.registrarVacina(db, ator, { ...base, turno: "2", doseRepetida: "on", cid10Indicacao: " b18.1 " } as never);
        expect([a.dose.turno, a.dose.doseRepetida, a.dose.cid10Indicacao]).toEqual([2, true, "B181"]);
        const b = await m.v.registrarVacina(db, ator, { ...base, lote: "T2" } as never);
        expect([b.dose.turno, b.dose.doseRepetida, b.dose.cid10Indicacao]).toEqual([null, false, null]); // opcionais
        await expect(m.v.registrarVacina(db, ator, { ...base, lote: "T3", turno: "4" } as never)).rejects.toThrow(/Turno/);
        await expect(m.v.registrarVacina(db, ator, { ...base, lote: "T4", cid10Indicacao: "XYZ" } as never)).rejects.toThrow(/CID-10 de indicação inválido/);
        throw new Desfazer();
      });
    } catch (e) { if (!(e instanceof Desfazer)) throw e; }
  });
});
