import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);
// dia remoto derivado do relógio: isola o relatório do acúmulo do banco de teste. Anos 2100+: sem horário de verão (o fuso de São Paulo teve verão até 2019 e a hora "08:00" mudaria em datas antigas)
const dia = new Date(Date.UTC(2100, 0, 1) + ((Math.floor(Date.now() / 1000) + 27375) % 36500) * 86400000).toISOString().slice(0, 10);

describe("relatório de consultas por agendamento (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); r: typeof import("@/server/relatorio-consultas") };
  let pa = "", pb = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, r: await import("@/server/relatorio-consultas") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    const mk = async (n: string, cbo: string) => (await db.insert(s.usuario).values({ login: `rc-${n}-${suf}`, nome: `Prof ${n} ${suf}`, senhaHash: "x", cbo } as never).returning())[0];
    const A = await mk("A", "225125"), B = await mk("B", "223505");
    pa = A.id; pb = B.id;
    const pac = async (n: string, nasc: string, sexo: "M" | "F") => (await db.insert(s.cidadao).values({ nome: `Rel ${n} ${suf}`, chaveFonetica: "RC", nascimento: nasc, sexo } as never).returning())[0].id;
    const anosAntes = (n: number) => { const d = new Date(`${dia}T12:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() - n); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }; // n anos completos no dia do teste
    const [homem40, mulher10, mulher70] = [await pac("h40", anosAntes(40), "M"), await pac("m10", anosAntes(10), "F"), await pac("m70", anosAntes(70), "F")];
    const hor = async (prof: string, hora: number) => (await db.insert(s.agendaHorario).values({ estabelecimentoId: ator.estabelecimentoId, profissionalId: prof, inicio: new Date(`${dia}T${String(hora).padStart(2, "0")}:00:00-03:00`), duracaoMin: 30 } as never).returning())[0].id;
    const ag = async (prof: string, hora: number, cid: string, extra: object) => db.insert(s.agendamento).values({ horarioId: await hor(prof, hora), cidadaoId: cid, ...extra } as never);
    await ag(pa, 8, homem40, { status: "CONSULTADO", urgencia: true });
    await ag(pa, 9, mulher10, { status: "FALTOU" });
    await ag(pa, 10, mulher70, { status: "CANCELADO", motivoCancelamento: "Viajou" });
    await ag(pb, 8, homem40, { status: "AGENDADO", demandaImediata: true });
    await ag(pb, 9, mulher70, { status: "CHEGOU", encaixe: true });
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });
  const rel = (extra: object = {}) => m.r.relatorioConsultasAgenda(m.db, ator, { de: dia, ate: dia, ...extra } as never);

  it("sintético por profissional conta cada situação e os totais batem com a soma dos grupos", async () => {
    const r = await rel();
    expect(r.totais).toEqual({ total: 5, agendado: 1, chegou: 1, consultado: 1, faltou: 1, cancelado: 1 });
    const a = r.grupos.find((g) => g.chave === `Prof A ${suf}`)!, b = r.grupos.find((g) => g.chave === `Prof B ${suf}`)!;
    expect(a).toMatchObject({ total: 3, consultado: 1, faltou: 1, cancelado: 1, agendado: 0, chegou: 0 });
    expect(b).toMatchObject({ total: 2, agendado: 1, chegou: 1 });
    expect(r.linhas).toEqual([]); // sintético não traz nomes de pacientes
  });
  it("agrupa por especialidade, dia, situação, sexo e faixa etária", async () => {
    expect((await rel({ agrupar: "ESPECIALIDADE" })).grupos.map((g) => [g.chave, g.total]).sort()).toEqual([["223505", 2], ["225125", 3]]);
    expect((await rel({ agrupar: "DIA" })).grupos).toEqual([expect.objectContaining({ chave: dia, total: 5 })]);
    expect((await rel({ agrupar: "SITUACAO" })).grupos.map((g) => g.chave).sort()).toEqual(["AGENDADO", "CANCELADO", "CHEGOU", "CONSULTADO", "FALTOU"]);
    expect((await rel({ agrupar: "SEXO" })).grupos.map((g) => [g.chave, g.total]).sort()).toEqual([["F", 3], ["M", 2]]);
    const faixas = Object.fromEntries((await rel({ agrupar: "FAIXA_ETARIA" })).grupos.map((g) => [g.chave, g.total]));
    expect(faixas).toEqual({ "40 a 59 anos": 2, "5 a 11 anos": 1, "60 anos ou mais": 2 });
  });
  it("filtros: profissional, CBO, situação, sexo, idade, urgência, demanda imediata e encaixe", async () => {
    expect((await rel({ profissionalId: pb })).totais.total).toBe(2);
    expect((await rel({ cbo: "225125" })).totais.total).toBe(3);
    expect((await rel({ situacao: "FALTOU" })).totais.total).toBe(1);
    expect((await rel({ sexo: "M" })).totais.total).toBe(2);
    expect((await rel({ urgencia: "S" })).totais.total).toBe(1); expect((await rel({ urgencia: "N" })).totais.total).toBe(4);
    expect((await rel({ demandaImediata: "S" })).totais.total).toBe(1);
    expect((await rel({ encaixe: "S" })).totais.total).toBe(1);
    expect((await rel({ idadeMin: 50 })).totais.total).toBe(2); expect((await rel({ idadeMax: 10 })).totais.total).toBe(1); expect((await rel({ idadeMin: 40, idadeMax: 40 })).totais.total).toBe(2);
    expect((await rel({ profissionalId: pa, situacao: "CONSULTADO", sexo: "M" })).totais.total).toBe(1);
  });
  it("analítico lista os agendamentos em ordem, com as marcas e o motivo do cancelamento", async () => {
    const r = await rel({ analitico: true });
    expect(r.linhas).toHaveLength(5); expect(r.truncado).toBe(false);
    expect(r.linhas[0]).toMatchObject({ dia, hora: "08:00", situacao: expect.any(String) });
    expect(r.linhas.find((l) => l.situacao === "CANCELADO")?.motivoCancelamento).toBe("Viajou");
    expect(r.linhas.find((l) => l.urgencia)?.paciente).toBe(`Rel h40 ${suf}`);
  });
  it("valida o período, a idade e as permissões, e não vaza outra unidade", async () => {
    await expect(rel({ de: "2026-02-01", ate: "2026-01-01" })).rejects.toThrow(/data inicial/);
    await expect(rel({ de: "2020-01-01", ate: "2026-01-01" })).rejects.toThrow(/366 dias/);
    await expect(rel({ idadeMin: 50, idadeMax: 10 })).rejects.toThrow(/Idade mínima/);
    await expect(rel({ cbo: "12" })).rejects.toThrow(/6 dígitos/);
    await expect(rel({ situacao: "XYZ" })).rejects.toThrow();
    for (const perfil of ["FATURAMENTO", "RECEPCAO"] as const) await expect(m.r.relatorioConsultasAgenda(m.db, { ...ator, perfil }, { de: dia, ate: dia } as never)).rejects.toThrow(/negado/); // o analítico traz nomes: exige leitura de prontuário
    await expect(m.r.relatorioConsultasAgenda(m.db, { ...ator, perfil: "MEDICO" as const }, { de: dia, ate: dia } as never)).resolves.toBeTruthy();
    const [outra] = await m.db.insert(m.s.estabelecimento).values({ cnes: `9${suf}0`, nome: `Outra ${suf}`, tipo: "UBS" } as never).returning();
    expect((await m.r.relatorioConsultasAgenda(m.db, { ...ator, estabelecimentoId: outra.id }, { de: dia, ate: dia } as never)).totais.total).toBe(0);
  });
});
