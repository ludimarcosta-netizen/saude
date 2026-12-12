import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("atestados e declarações (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; a: typeof import("@/server/atestado") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, a: await import("@/server/atestado") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [x] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = x.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Atestado ${suf}`, nascimento: "1985-02-02", sexo: "M" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("afastamento calcula o período final e só guarda o CID se autorizado", async () => {
    const a = await m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "AFASTAMENTO", dias: "3", dataInicial: "2026-12-01", cid: "j11", mostrarCid: "on" } as never);
    expect([a.dias, a.dataInicial, a.dataFinal, a.cid, a.mostrarCid]).toEqual([3, "2026-12-01", "2026-12-04", "J11", true]);
    const b = await m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "AFASTAMENTO", dias: "2", cid: "J11" } as never);
    expect([b.cid, b.mostrarCid]).toEqual([null, false]);
    await expect(m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "AFASTAMENTO" } as never)).rejects.toThrow(/dias/);
    await expect(m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "AFASTAMENTO", dias: "2", mostrarCid: "on" } as never)).rejects.toThrow(/CID/);
  });
  it("regras de cada tipo: maternidade 120/180, sanidade exige apto, comparecimento com horário", async () => {
    await expect(m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "LICENCA_MATERNIDADE", dias: "90" } as never)).rejects.toThrow(/120 ou 180/);
    const l = await m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "LICENCA_MATERNIDADE", dias: "120", dataInicial: "2026-01-01" } as never);
    expect(l.dataFinal).toBe("2026-04-30"); // maternidade: último dia (120 dias a partir de 01/01)
    await expect(m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "SANIDADE" } as never)).rejects.toThrow(/apto/);
    const s = await m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "SANIDADE", apto: "true" } as never);
    expect([s.apto, s.dias]).toEqual([true, null]);
    const c = await m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "COMPARECIMENTO", horaInicial: "08:00", horaFinal: "09:30", acompanhante: "Maria" } as never);
    expect([c.horaInicial, c.horaFinal, c.acompanhante]).toEqual(["08:00", "09:30", "Maria"]);
    await expect(m.a.emitirAtestado(m.db, ator, { cidadaoId: pac, tipo: "COMPARECIMENTO", horaInicial: "10:00", horaFinal: "09:00" } as never)).rejects.toThrow(/Hora final/);
  });
  it("impressão traz paciente, profissional e unidade; perfis sem permissão não emitem", async () => {
    const a = (await m.a.atestadosDoCidadao(m.db, ator, pac))[0];
    const r = await m.a.atestadoParaImpressao(m.db, ator, a.id);
    expect([r.paciente.startsWith("Atestado"), r.profissional.length > 0, r.unidade.length > 0]).toEqual([true, true, true]);
    await expect(m.a.emitirAtestado(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, tipo: "SANIDADE", apto: "true" } as never)).rejects.toThrow(/negado/);
    await expect(m.a.atestadoParaImpressao(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, a.id)).rejects.toThrow(/não encontrado/);
  });
});
