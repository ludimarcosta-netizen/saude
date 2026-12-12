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

describe("interações com o usuário do serviço (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; i: typeof import("@/server/interacao"); l: typeof import("@/server/lista-espera"); cid: typeof import("@/server/cidadao") };
  let a = "", b = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, i: await import("@/server/interacao"), l: await import("@/server/lista-espera"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    a = (await m.cid.criarCidadao(db, ator, { nome: `Interação A ${suf}`, nascimento: "1975-05-05", sexo: "F", cns: cns("89816" + "55" + suf) })).id;
    b = (await m.cid.criarCidadao(db, ator, { nome: `Interação B ${suf}`, nascimento: "1976-06-06", sexo: "M", cns: cns("89817" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra com protocolo único, lista do mais novo ao mais antigo e valida entrada", async () => {
    const x = await m.i.registrarInteracao(m.db, ator, { cidadaoId: a, tipo: "CONSULTA", observacao: "Paciente não respondeu ao chamado" });
    const y = await m.i.registrarInteracao(m.db, ator, { cidadaoId: a, tipo: "EXAME", observacao: "Retorno do resultado" });
    expect(x.protocolo).toMatch(/^\d{17}$/); expect(y.protocolo).not.toBe(x.protocolo);
    expect((await m.i.interacoesDoCidadao(m.db, ator, a)).map((r) => r.i.id)).toEqual([y.id, x.id]);
    await expect(m.i.registrarInteracao(m.db, ator, { cidadaoId: a, tipo: "OUTRO" as never, observacao: "xxxx" })).rejects.toThrow();
    await expect(m.i.registrarInteracao(m.db, ator, { cidadaoId: a, tipo: "EXAME", observacao: "  " })).rejects.toThrow(/Descreva/);
  });
  it("vincula à lista de espera só do próprio paciente e exige permissão", async () => {
    const le = await m.l.incluirNaLista(m.db, ator, { cidadaoId: a, tipo: "ENC", cbo: String(300000 + Number(suf) % 99999) });
    await m.i.registrarInteracao(m.db, ator, { cidadaoId: a, tipo: "LISTA_ESPERA", observacao: "Contato por telefone", listaEsperaId: le.id });
    await expect(m.i.registrarInteracao(m.db, ator, { cidadaoId: b, tipo: "LISTA_ESPERA", observacao: "Outro paciente", listaEsperaId: le.id })).rejects.toThrow(/não pertence/);
    await expect(m.i.registrarInteracao(m.db, { ...ator, perfil: "FARMACEUTICO" }, { cidadaoId: a, tipo: "CONSULTA", observacao: "sem permissão" })).rejects.toThrow(/negado/);
  });
});
