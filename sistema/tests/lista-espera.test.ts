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
const cbo = String(200000 + Number(suf) % 99999);

describe("lista de espera (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; l: typeof import("@/server/lista-espera"); cid: typeof import("@/server/cidadao") };
  let a = "", b = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, l: await import("@/server/lista-espera"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    a = (await m.cid.criarCidadao(db, ator, { nome: `Espera A ${suf}`, nascimento: "1960-01-01", sexo: "F", cns: cns("89811" + "55" + suf) })).id;
    b = (await m.cid.criarCidadao(db, ator, { nome: `Espera B ${suf}`, nascimento: "1961-02-02", sexo: "M", cns: cns("89812" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("posição na especialidade: maior gravidade primeiro; não repete o mesmo pedido aguardando", async () => {
    const x = await m.l.incluirNaLista(m.db, ator, { cidadaoId: a, tipo: "ENC", gravidade: 2, cbo });
    const y = await m.l.incluirNaLista(m.db, ator, { cidadaoId: b, tipo: "ENC", gravidade: 4, cbo });
    await expect(m.l.incluirNaLista(m.db, ator, { cidadaoId: a, tipo: "ENC", cbo })).rejects.toThrow(/já aguarda/);
    const l = await m.l.listarEspera(m.db, ator, { cbo });
    expect(l.map((i) => [i.e.id, i.posicao])).toEqual([[y.id, 1], [x.id, 2]]);
    const so = await m.l.listarEspera(m.db, ator, { cbo, q: `Espera A ${suf}` }); // o filtro por nome não muda a posição
    expect(so[0].posicao).toBe(2);
    expect(y.protocolo).toBeGreaterThan(x.protocolo);
  });
  it("agenda, finaliza e exclui exigindo motivo e justificativa; só age sobre quem está na lista", async () => {
    const [x] = await m.l.listarEspera(m.db, ator, { cbo, q: `Espera A ${suf}` });
    await m.l.marcarAgendado(m.db, ator, x.e.id);
    await expect(m.l.marcarAgendado(m.db, ator, x.e.id)).rejects.toThrow(/situação/);
    await expect(m.l.finalizarEspera(m.db, ator, x.e.id, "ok", "")).rejects.toThrow(/justificativa/i);
    const f = await m.l.finalizarEspera(m.db, ator, x.e.id, "Atendido", "Consulta realizada");
    expect([f.situacao, f.motivoEncerramento]).toEqual(["FIN", "Atendido"]);
    await expect(m.l.excluirDaLista(m.db, ator, x.e.id, "Erro", "Lançado por engano")).rejects.toThrow(/situação/);
    const [y] = await m.l.listarEspera(m.db, ator, { cbo, q: `Espera B ${suf}` });
    expect((await m.l.excluirDaLista(m.db, ator, y.e.id, "Duplicado", "Já consta em outro protocolo")).situacao).toBe("EXC");
  });
  it("valida CBO, CID e perfil", async () => {
    await expect(m.l.incluirNaLista(m.db, ator, { cidadaoId: a, cbo: "12" })).rejects.toThrow(/CBO/);
    await expect(m.l.incluirNaLista(m.db, ator, { cidadaoId: a, cid10: "XX" })).rejects.toThrow(/CID/);
    await expect(m.l.incluirNaLista(m.db, { ...ator, perfil: "FARMACEUTICO" }, { cidadaoId: a })).rejects.toThrow(/negado/);
  });
});
