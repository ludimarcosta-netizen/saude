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

describe("fila de internação (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; f: typeof import("@/server/fila-internacao"); cid: typeof import("@/server/cidadao") };
  let p = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, f: await import("@/server/fila-internacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    p = (await m.cid.criarCidadao(db, ator, { nome: `Fila Int ${suf}`, nascimento: "1970-02-02", sexo: "M", cns: cns("89808" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("inclui, recusa duplicado, alterna observação e lista aguardando", async () => {
    const f = await m.f.incluirNaFila(m.db, ator, { cidadaoId: p, observacao: "aguarda vaga" });
    await expect(m.f.incluirNaFila(m.db, ator, { cidadaoId: p })).rejects.toThrow(/já está/);
    await m.f.alternarObservacao(m.db, ator, f.id);
    const l = await m.f.listarFila(m.db, ator, { q: `Fila Int ${suf}` });
    expect(l).toHaveLength(1);
    expect(l[0].f.emObservacao).toBe(true);
  });
  it("marca internado, exclui e só deixa agir sobre quem aguarda", async () => {
    const [x] = await m.f.listarFila(m.db, ator, { q: `Fila Int ${suf}` });
    await m.f.marcarInternado(m.db, ator, x.f.id);
    await expect(m.f.excluirDaFila(m.db, ator, x.f.id)).rejects.toThrow(/aguardando/);
    expect(await m.f.listarFila(m.db, ator, { q: `Fila Int ${suf}` })).toHaveLength(0);
    expect(await m.f.listarFila(m.db, ator, { situacao: "INTERNADO", q: `Fila Int ${suf}` })).toHaveLength(1);
    const novo = await m.f.incluirNaFila(m.db, ator, { cidadaoId: p });
    await m.f.excluirDaFila(m.db, ator, novo.id);
    expect(await m.f.listarFila(m.db, ator, { situacao: "EXCLUIDO", q: `Fila Int ${suf}` })).toHaveLength(1);
  });
  it("exige permissão para gerir a fila", async () => {
    await expect(m.f.incluirNaFila(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: p })).rejects.toThrow(/negado/);
  });
});
