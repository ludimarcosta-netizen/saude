import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const t = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((t + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("requisição de exame citopatológico (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/citopatologico"); cid: typeof import("@/server/cidadao") };
  let mulher = "", homem = "", inativa = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/citopatologico"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    mulher = (await m.cid.criarCidadao(db, ator, { nome: `Citopato Mulher ${suf}`, nascimento: "1990-06-15", sexo: "F", nomeMae: "Mae Teste", cns: cns("89807" + "91" + suf), racaCor: 3 } as never)).id;
    homem = (await m.cid.criarCidadao(db, ator, { nome: `Citopato Homem ${suf}`, nascimento: "1990-06-15", sexo: "M", cns: cns("89807" + "92" + suf) } as never)).id;
    inativa = (await m.cid.criarCidadao(db, ator, { nome: `Citopato Inativa ${suf}`, nascimento: "1985-01-01", sexo: "F", cns: cns("89807" + "93" + suf) } as never)).id;
    await db.update(s.cidadao).set({ ativo: false }).where(eq(s.cidadao.id, inativa));
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("devolve paciente, unidade, profissional e idade; só para sexo feminino e paciente ativa; exige permissão clínica", async () => {
    const x = await m.c.requisicaoCitopatologico(m.db, ator, mulher);
    expect(x).toMatchObject({ nome: `Citopato Mulher ${suf}`, nomeMae: "Mae Teste", racaCor: 3, sexo: "F" });
    const hoje = new Date(Date.now() - 3 * 3600000);
    expect(x.idade).toBe(hoje.getUTCFullYear() - 1990 - ((hoje.getUTCMonth() + 1 < 6 || (hoje.getUTCMonth() + 1 === 6 && hoje.getUTCDate() < 15)) ? 1 : 0));
    expect(x.cnes).toMatch(/^\d{7}$/); expect(x.profissional.nome).toBeTruthy();
    await expect(m.c.requisicaoCitopatologico(m.db, ator, homem)).rejects.toThrow(/sexo feminino/);
    await expect(m.c.requisicaoCitopatologico(m.db, ator, inativa)).rejects.toThrow(/não encontrada ou inativa/);
    await expect(m.c.requisicaoCitopatologico(m.db, { ...ator, perfil: "RECEPCAO" }, mulher)).rejects.toThrow(/negado/);
    await expect(m.c.requisicaoCitopatologico(m.db, ator, "nao-e-uuid")).rejects.toThrow();
    const log = await m.db.select().from(m.s.auditLog).where(eq(m.s.auditLog.entidadeId, mulher));
    expect(log.some((l) => JSON.stringify(l.depois ?? {}).includes("citopatologico"))).toBe(true);
  });
});
