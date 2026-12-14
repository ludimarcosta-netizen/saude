import { randomInt } from "node:crypto";
import { unzipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
function cpfAleat() {
  const n = Array.from({ length: 9 }, () => randomInt(0, 10));
  if (n.every((d) => d === n[0])) n[0] = (n[0] + 1) % 10;
  const d1 = ((n.reduce((a, d, i) => a + d * (10 - i), 0) * 10) % 11) % 10;
  const d2 = (([...n, d1].reduce((a, d, i) => a + d * (11 - i), 0) * 10) % 11) % 10;
  return [...n, d1, d2].join("");
}
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const t = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((t + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
// dia remoto derivado do relógio (1 dia a cada segundo), defasado dos outros testes de lote
const dia = new Date(Date.UTC(1900, 0, 1) + ((Math.floor(Date.now() / 1000) + 9125) % 36500) * 86400000).toISOString().slice(0, 10);
const inst = { remetente: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, originadora: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, versaoFicha: { major: 8, minor: 7, revision: 5 } };

describe("lote e-SUS de Marcadores de Consumo Alimentar (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); esus: typeof import("@/server/esus"); cid: typeof import("@/server/cidadao") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, esus: await import("@/server/esus"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("gera a ficha completa e transforma cada falta em pendência (CBO fora da lista do PEC, sem CNS, sem CPF, resposta incompleta)", async () => {
    const { PERGUNTAS } = await import("@/lib/integracoes/esus/consumo-alimentar");
    const completas = PERGUNTAS.MAIOR_2A.map((q) => (q.multipla ? { pergunta: q.codigo, multipla: [0, 2] } : { pergunta: q.codigo, resposta: 1 }));
    const prof = async (login: string, extra: object) => (await m.db.insert(m.s.usuario).values({ login: `ca-${login}-${suf}`, nome: `Prof ${login} ${suf}`, senhaHash: "x", ...extra } as never).returning())[0];
    const ok = await prof("ok", { cns: cns("70880" + "55" + suf), cbo: "223505" }), cboRuim = await prof("cbo", { cns: cns("70880" + "56" + suf), cbo: "411010" }), semCns = await prof("cns", { cbo: "223505" });
    const pac = async (n: string, extra: object) => (await m.db.insert(m.s.cidadao).values({ nome: `Cons ${n} ${suf}`, chaveFonetica: "CN", nascimento: "1980-01-01", sexo: "F", ...extra } as never).returning())[0];
    const comCpf = await pac("cpf", { cpf: cpfAleat() }), soCns = await pac("cns", { cns: cns("89890" + "55" + suf) }), p2 = await pac("cpf2", { cpf: cpfAleat() }), p3 = await pac("cpf3", { cpf: cpfAleat() });
    const ficha = (profissionalId: string, cidadaoId: string, respostas: object = completas) => ({ cidadaoId, estabelecimentoId: ator.estabelecimentoId, profissionalId, data: dia, faixa: "MAIOR_2A", localAtendimento: 1, respostas });
    await m.db.insert(m.s.consumoAlimentar).values([ficha(ok.id, comCpf.id), ficha(cboRuim.id, p2.id), ficha(semCns.id, p3.id), ficha(ok.id, soCns.id), ficha(ok.id, (await pac("inc", { cpf: cpfAleat() })).id, [{ pergunta: 0, resposta: 1 }])] as never);
    const r = await m.esus.gerarLoteConsumoAlimentar(m.db, ator, { de: dia, ate: dia, ibge: "5205471", instalacao: inst });
    expect(r.fichas).toBe(1);
    const txt = r.pendencias.join("\n");
    expect(txt).toContain("CBO 411010 não é aceito pelo PEC");
    expect(txt).toContain("sem CNS válido ou CBO");
    expect(txt).toContain("ESUS_JUSTIFICATIVA_SEM_CPF");
    expect(txt).toContain("sem resposta (o PEC exige todas");
    const arq = unzipSync(r.arquivo!);
    expect(Object.keys(arq)).toHaveLength(1);
    expect(Object.keys(arq)[0].endsWith(".esus")).toBe(true);
  });
  it("o INE da equipe ativa do profissional vai no arquivo; sem vínculo ativo não vai", async () => {
    const { PERGUNTAS } = await import("@/lib/integracoes/esus/consumo-alimentar");
    const completas = PERGUNTAS.MAIOR_2A.map((q) => (q.multipla ? { pergunta: q.codigo, multipla: [0, 2] } : { pergunta: q.codigo, resposta: 1 }));
    const outroDia = new Date(Date.parse(`${dia}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
    const [prof] = await m.db.insert(m.s.usuario).values({ login: `ca-ine-${suf}`, nome: `Prof Ine ${suf}`, senhaHash: "x", cns: cns("70881" + "55" + suf), cbo: "223505" } as never).returning();
    const [pac] = await m.db.insert(m.s.cidadao).values({ nome: `Cons Ine ${suf}`, chaveFonetica: "CI", nascimento: "1980-01-01", sexo: "F", cpf: cpfAleat() } as never).returning();
    await m.db.insert(m.s.consumoAlimentar).values({ cidadaoId: pac.id, estabelecimentoId: ator.estabelecimentoId, profissionalId: prof.id, data: outroDia, faixa: "MAIOR_2A", localAtendimento: 1, respostas: completas } as never);
    // o dia remoto do relógio se repete a cada ~10 h; rodadas anteriores podem ter deixado fichas nele, então o zip pode ter vários arquivos: lê todos
    const txtDe = (zip: Uint8Array | null) => Object.values(unzipSync(zip!)).map((u) => Buffer.from(u).toString("latin1")).join("\n");
    const ine = `7${suf}001`;
    expect(txtDe((await m.esus.gerarLoteConsumoAlimentar(m.db, ator, { de: outroDia, ate: outroDia, ibge: "5205471", instalacao: inst })).arquivo)).not.toContain(ine);
    const [eq1] = await m.db.insert(m.s.equipe).values({ estabelecimentoId: ator.estabelecimentoId, ine, nome: `Equipe Ine ${suf}` } as never).returning();
    const [v] = await m.db.insert(m.s.equipeMembro).values({ equipeId: eq1.id, usuarioId: prof.id, entradaEm: "2020-01-01" } as never).returning();
    expect(txtDe((await m.esus.gerarLoteConsumoAlimentar(m.db, ator, { de: outroDia, ate: outroDia, ibge: "5205471", instalacao: inst })).arquivo)).toContain(ine);
    await m.db.update(m.s.equipeMembro).set({ saidaEm: "2021-01-01" }).where(eq(m.s.equipeMembro.id, v.id));
    expect(txtDe((await m.esus.gerarLoteConsumoAlimentar(m.db, ator, { de: outroDia, ate: outroDia, ibge: "5205471", instalacao: inst })).arquivo)).not.toContain(ine);
  });
  it("sem fichas no período não gera arquivo; exige permissão de faturamento", async () => {
    const r = await m.esus.gerarLoteConsumoAlimentar(m.db, ator, { de: "1850-01-01", ate: "1850-01-02", ibge: "5205471", instalacao: inst });
    expect(r.fichas).toBe(0); expect(r.arquivo).toBeNull();
    await expect(m.esus.gerarLoteConsumoAlimentar(m.db, { ...ator, perfil: "RECEPCAO" }, { de: dia, ate: dia, ibge: "5205471", instalacao: inst })).rejects.toThrow(/negado/);
  });
  it("hora do atendimento sem hora registrada é meio-dia de Brasília, mas nunca no futuro", async () => {
    const { horaAtendimento } = await import("@/server/esus");
    const agora = new Date("2026-12-13T08:00:00-03:00"); // antes do meio-dia
    expect(horaAtendimento("2026-12-13", agora)).toBe(agora.getTime() - 60_000);
    expect(horaAtendimento("2026-12-12", agora)).toBe(Date.parse("2026-12-12T12:00:00-03:00"));
    expect(horaAtendimento("2026-12-13", new Date("2026-12-13T15:00:00-03:00"))).toBe(Date.parse("2026-12-13T12:00:00-03:00"));
  });
});
