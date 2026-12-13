import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("número do prontuário por unidade (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/cidadao") };
  let p1 = "", p2 = "", outraUnidade = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    p1 = (await m.c.criarCidadao(db, ator, { nome: `Prontuario Um ${suf}`, nascimento: "1971-04-04", sexo: "F" })).id;
    p2 = (await m.c.criarCidadao(db, ator, { nome: `Prontuario Dois ${suf}`, nascimento: "1972-05-05", sexo: "M" })).id;
    [{ id: outraUnidade }] = await db.insert(s.estabelecimento).values({ cnes: `9${suf}0`.slice(0, 7), nome: `Unidade Prontuario ${suf}`, tipo: "UBS" }).returning();
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("define o número, localiza o paciente por ele só na unidade, troca o número e audita o anterior", async () => {
    const n1 = `${suf}-0`, n2 = `${suf}-1`;
    await m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p1, numero: ` ${n1} ` });
    expect((await m.c.numerosDeProntuario(m.db, ator, p1)).map((x) => x.numero)).toEqual([n1]);
    expect((await m.c.buscarCidadaos(m.db, ator, n1)).map((x) => x.id)).toContain(p1);
    expect((await m.c.buscarCidadaos(m.db, { ...ator, estabelecimentoId: outraUnidade }, n1)).map((x) => x.id)).not.toContain(p1);
    await m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p1, numero: n1 }); // repetir o mesmo não muda nada
    await m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p1, numero: n2 });
    expect((await m.c.numerosDeProntuario(m.db, ator, p1)).map((x) => x.numero)).toEqual([n2]);
    expect((await m.c.buscarCidadaos(m.db, ator, n1)).map((x) => x.id)).not.toContain(p1);
    const log = await m.db.select().from(m.s.auditLog).where(eq(m.s.auditLog.entidade, "prontuario_numero"));
    expect(log.some((x) => JSON.stringify(x.antes ?? {}).includes(n1) && JSON.stringify(x.depois).includes(n2))).toBe(true);
  });
  it("recusa número de outro paciente na mesma unidade, mas aceita em outra; valida o formato e a permissão", async () => {
    const n = `${suf}-9`;
    await m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p1, numero: n });
    await expect(m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p2, numero: n })).rejects.toThrow(/já pertence a outro paciente/);
    await m.c.definirNumeroProntuario(m.db, { ...ator, estabelecimentoId: outraUnidade }, { cidadaoId: p2, numero: n });
    expect((await m.c.numerosDeProntuario(m.db, ator, p2)).map((x) => x.unidade)).toEqual([`Unidade Prontuario ${suf}`]);
    await expect(m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p2, numero: "abc" })).rejects.toThrow(/dígitos e hífen/);
    await expect(m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p2, numero: "1".repeat(16) })).rejects.toThrow(/até 15/);
    await expect(m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: p2, numero: "  " })).rejects.toThrow();
    await expect(m.c.definirNumeroProntuario(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, { cidadaoId: p2, numero: `${suf}-5` })).rejects.toThrow(/negado/);
    await expect(m.c.definirNumeroProntuario(m.db, ator, { cidadaoId: "00000000-0000-4000-8000-000000000000", numero: `${suf}-6` })).rejects.toThrow(/Paciente não encontrado/);
  });
});
