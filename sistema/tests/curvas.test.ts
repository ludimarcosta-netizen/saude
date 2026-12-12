import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);

describe("curvas de crescimento da OMS (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; c: typeof import("@/server/curvas"); t: typeof import("@/server/triagem"); cid: typeof import("@/server/cidadao") };
  let menino = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, c: await import("@/server/curvas"), t: await import("@/server/triagem"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    const nasc = new Date(Date.now() - 12 * 30.4375 * 86400000).toISOString().slice(0, 10); // 12 meses
    menino = (await m.cid.criarCidadao(db, ator, { nome: `Curva Menino ${suf}`, nascimento: nasc, sexo: "M", cns: cns("89815" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("escore Z pelo método LMS: a mediana vale 0 e 1 DP acima vale +1", () => {
    // meninos ao nascer (OMS): L=0,3487 M=3,3464 S=0,14602; +1 DP = 3,859 kg
    expect(m.c.escoreZ(3.3464, 0.3487, 3.3464, 0.14602)).toBeCloseTo(0, 6);
    expect(m.c.escoreZ(3.859, 0.3487, 3.3464, 0.14602)).toBeCloseTo(1, 2);
    expect(m.c.escoreZ(10, 0, 10, 0.1)).toBe(0); // L = 0 usa o logaritmo
    expect(m.c.classeZ(-2.5)).toMatch(/Abaixo/);
    expect(m.c.classeZ(0.4)).toBe("Dentro do esperado");
    expect(m.c.classeZ(3.5)).toMatch(/Muito acima/);
  });
  it("calcula idade em meses e ignora medida sem o dado do tipo escolhido", async () => {
    expect(m.c.idadeEmMeses("2020-01-01", new Date("2020-07-02T12:00:00Z"))).toBeCloseTo(6, 0);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: menino, pesoKg: "9,6" } as never);
    const p = await m.c.curvaCrescimento(m.db, ator, menino, "peso");
    expect(p.pontos).toHaveLength(1);
    expect(p.pontos[0].mes).toBeGreaterThan(11); expect(p.pontos[0].mes).toBeLessThan(13);
    expect(Math.abs(p.pontos[0].z)).toBeLessThan(1); // 9,6 kg aos 12 meses é próximo da mediana masculina (9,6)
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: menino, pesoKg: "9,6" } as never); // mesma aferição gravada duas vezes no mesmo dia
    expect((await m.c.curvaCrescimento(m.db, ator, menino, "peso")).pontos).toHaveLength(1);
    expect((await m.c.curvaCrescimento(m.db, ator, menino, "estatura")).pontos).toHaveLength(0);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: menino, alturaCm: "75" } as never);
    expect((await m.c.curvaCrescimento(m.db, ator, menino, "imc")).pontos).toHaveLength(0); // IMC precisa de peso e altura na mesma medida
  });
  it("traz as sete curvas por mês e recusa tipo inválido e perfil sem permissão", async () => {
    const p = await m.c.curvaCrescimento(m.db, ator, menino, "peso");
    expect(p.referencia[0]).toHaveLength(11);
    expect(p.referencia[12][7]).toBeCloseTo(9.6, 0);
    await expect(m.c.curvaCrescimento(m.db, ator, menino, "gordura")).rejects.toThrow();
    await expect(m.c.curvaCrescimento(m.db, { ...ator, perfil: "FARMACEUTICO" }, menino, "peso")).rejects.toThrow(/negado/);
  });
});
