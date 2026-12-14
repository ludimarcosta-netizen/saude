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
const inst = { remetente: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, originadora: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, versaoFicha: { major: 8, minor: 7, revision: 5 } };

describe("lote e-SUS de atendimento individual (PostgreSQL real)", () => {
  let db: typeof import("@/db/client")["db"], s: typeof import("@/db/schema"), esus: typeof import("@/server/esus");
  const t0 = new Date(Date.now() - 3600_000);
  beforeAll(async () => {
    db = (await import("@/db/client")).db; s = await import("@/db/schema"); esus = await import("@/server/esus");
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("gera ficha para profissional completo e lista pendências dos incompletos", async () => {
    const [ok] = await db.insert(s.usuario).values({ login: `esus-ok-${suf}`, senhaHash: "x", nome: "Prof OK", cns: cns("70860" + "55" + suf), cbo: "225125" }).returning();
    const [sem] = await db.insert(s.usuario).values({ login: `esus-sem-${suf}`, senhaHash: "x", nome: "Prof Sem" }).returning();
    const [pac] = await db.insert(s.cidadao).values({ nome: `Pac Esus ${suf}`, chaveFonetica: "PAC", nascimento: "1980-05-05", sexo: "F", cpf: cpfAleat(), cns: cns("89807" + "66" + suf) }).returning();
    const [pacSemCpf] = await db.insert(s.cidadao).values({ nome: `Pac SemCpf ${suf}`, chaveFonetica: "PAC", nascimento: "1981-05-05", sexo: "M", cns: cns("89807" + "67" + suf) }).returning();
    const mk = (p: string) => ({ cidadaoId: pac.id, profissionalId: p, estabelecimentoId: ator.estabelecimentoId, status: "FINALIZADO", condutaEsus: 5, finalizadoEm: new Date(t0.getTime() + 600_000), criadoEm: t0, cid10: "J06.9" });
    const [dent] = await db.insert(s.usuario).values({ login: `esus-dent-${suf}`, senhaHash: "x", nome: "Prof Dent", cns: cns("70860" + "56" + suf), cbo: "223293" }).returning();
    await db.insert(s.atendimento).values([mk(ok.id), mk(sem.id), mk(dent.id), { ...mk(dent.id), encaminhamentosOdonto: [2], vigilanciaBucal: [3] }, { ...mk(ok.id), cidadaoId: pacSemCpf.id }]);
    const r = await esus.gerarLoteAtendimentoIndividual(db, ator, { de: new Date(t0.getTime() - 1000), ate: new Date(t0.getTime() + 1000), ibge: "5205471", instalacao: inst });
    expect(r.fichas).toBeGreaterThanOrEqual(2); // individual + odontológica (com encaminhamento e vigilância preenchidos)
    expect(r.pendencias.join()).toContain(`esus-sem-${suf}`);
    expect(r.pendencias.join()).toContain("atendimento odontológico sem encaminhamento"); // não inventa dado clínico
    expect(r.pendencias.join()).toContain("ESUS_JUSTIFICATIVA_SEM_CPF"); // paciente só com CNS não é enviado sem justificativa configurada
    const arq = unzipSync(r.arquivo!);
    expect(Object.keys(arq).every((n) => n.endsWith(".esus"))).toBe(true);
  });
  it("atendimento clínico sem conduta registrada vira pendência e não vai no lote", async () => {
    const { eq } = await import("drizzle-orm");
    await db.update(s.atendimento).set({ condutaEsus: null }).where(eq(s.atendimento.profissionalId, (await db.select().from(s.usuario).where(eq(s.usuario.login, `esus-ok-${suf}`)))[0].id));
    const r = await esus.gerarLoteAtendimentoIndividual(db, ator, { de: new Date(t0.getTime() - 1000), ate: new Date(t0.getTime() + 1000), ibge: "5205471", instalacao: inst });
    expect(r.pendencias.join()).toContain("conduta não registrada");
  });
  it("exige permissão de faturamento", async () => {
    await expect(esus.gerarLoteAtendimentoIndividual(db, { ...ator, perfil: "RECEPCAO" }, { de: t0, ate: t0, ibge: "5205471", instalacao: inst })).rejects.toThrow(/negado/);
  });
});
