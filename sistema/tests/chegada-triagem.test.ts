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
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

describe("chegada para triagem (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; c: typeof import("@/server/chegada-triagem"); t: typeof import("@/server/triagem"); cid: typeof import("@/server/cidadao") };
  let a = "", b = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, c: await import("@/server/chegada-triagem"), t: await import("@/server/triagem"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    a = (await m.cid.criarCidadao(db, ator, { nome: `Chegada A ${suf}`, nascimento: "1985-05-05", sexo: "F", cns: cns("89809" + "55" + suf) })).id;
    b = (await m.cid.criarCidadao(db, ator, { nome: `Chegada B ${suf}`, nascimento: "1995-06-06", sexo: "M", cns: cns("89810" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra chegada, recusa repetição no dia e passa a TRIADO após a triagem", async () => {
    await m.c.registrarChegada(m.db, ator, { cidadaoId: a, acompanhante: "Mãe" });
    await expect(m.c.registrarChegada(m.db, ator, { cidadaoId: a })).rejects.toThrow(/já registrou/);
    let x = (await m.c.chegadasDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === a)!;
    expect([x.situacao, x.acompanhante]).toEqual(["AGUARDANDO_TRIAGEM", "Mãe"]);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: a, risco: "URGENTE", pesoKg: "60" } as never);
    x = (await m.c.chegadasDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === a)!;
    expect([x.situacao, x.risco]).toEqual(["TRIADO", "URGENTE"]);
  });
  it("marca faltante e só permite agir em chegada aberta; exige permissão", async () => {
    const c = await m.c.registrarChegada(m.db, ator, { cidadaoId: b });
    await m.c.marcarFaltante(m.db, ator, c.id);
    await expect(m.c.registrarSaida(m.db, ator, c.id)).rejects.toThrow(/encerrada/);
    expect((await m.c.chegadasDoDia(m.db, ator, hoje)).find((i) => i.id === c.id)!.situacao).toBe("FALTANTE");
    await expect(m.c.registrarChegada(m.db, { ...ator, perfil: "FARMACEUTICO" }, { cidadaoId: b })).rejects.toThrow(/negado/);
    await expect(m.c.chegadasDoDia(m.db, ator, "amanhã")).rejects.toThrow(/Data/);
  });
});
