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
const inst = { remetente: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, originadora: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, versao: { major: 5, minor: 2, revision: 3 } } as never;

describe("CIAP-2 como diagnóstico do atendimento (PostgreSQL real)", () => {
  let db: typeof import("@/db/client")["db"], s: typeof import("@/db/schema"), p: typeof import("@/server/prontuario"), esus: typeof import("@/server/esus"), cid: typeof import("@/server/cidadao");
  let pac = "";
  const t0 = new Date(Date.now() - 2 * 3600_000);
  beforeAll(async () => {
    db = (await import("@/db/client")).db; s = await import("@/db/schema"); p = await import("@/server/prontuario"); esus = await import("@/server/esus"); cid = await import("@/server/cidadao");
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Ciap Pac ${suf}`, nascimento: "1980-05-05", sexo: "F", cpf: cpfAleat(), cns: cns("89807" + "81" + suf) } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("grava CIAP-2 em maiúsculas, recusa formato inválido e código fora do catálogo", async () => {
    const a = await p.iniciarAtendimento(db, ator, { cidadaoId: pac, subjetivo: "s", objetivo: "o", avaliacao: "a", plano: "p", ciaps: " a04, k86 " } as never);
    expect(a.ciaps).toEqual(["A04", "K86"]);
    await expect(p.iniciarAtendimento(db, ator, { cidadaoId: pac, ciaps: "A4" } as never)).rejects.toThrow(/CIAP-2 inválido/);
    await expect(p.iniciarAtendimento(db, ator, { cidadaoId: pac, ciaps: "Z99" } as never)).rejects.toThrow(/não consta no catálogo: Z99/);
    const b = await p.salvarRascunho(db, ator, a.id, { subjetivo: "s", objetivo: "o", avaliacao: "a", plano: "p", ciaps: "A04" } as never);
    expect(b.ciaps).toEqual(["A04"]);
    const c = await p.iniciarAtendimento(db, ator, { cidadaoId: pac, subjetivo: "s" } as never);
    expect(c.ciaps).toBeNull(); // sem CIAP: não muda o comportamento anterior
  });

  it("atendimento só com CIAP-2 (sem CID-10) entra no lote do e-SUS como problema/condição; sem nenhum dos dois vira pendência", async () => {
    const [prof] = await db.insert(s.usuario).values({ login: `ciap-${suf}`, senhaHash: "x", nome: "Prof Ciap", cns: cns("70860" + "81" + suf), cbo: "225125" }).returning();
    const base = { cidadaoId: pac, profissionalId: prof.id, estabelecimentoId: ator.estabelecimentoId, status: "FINALIZADO", condutaEsus: 5, finalizadoEm: new Date(t0.getTime() + 600_000), criadoEm: t0 };
    await db.insert(s.atendimento).values({ ...base, ciaps: ["A04"] } as never);
    const r = await esus.gerarLoteAtendimentoIndividual(db, ator, { de: new Date(t0.getTime() - 1000), ate: new Date(t0.getTime() + 1000), ibge: "5205471", instalacao: inst });
    expect(r.fichas).toBeGreaterThanOrEqual(1);
    expect(r.pendencias.filter((x) => x.includes(`ciap-${suf}`)).join()).not.toContain("sem CID-10");
    expect(Object.keys(unzipSync(r.arquivo!)).every((n) => n.endsWith(".esus"))).toBe(true);
    await db.update(s.atendimento).set({ ciaps: null }).where(eq(s.atendimento.profissionalId, prof.id));
    const r2 = await esus.gerarLoteAtendimentoIndividual(db, ator, { de: new Date(t0.getTime() - 1000), ate: new Date(t0.getTime() + 1000), ibge: "5205471", instalacao: inst });
    expect(r2.pendencias.join()).toContain("sem CID-10 nem CIAP-2");
  });
});
