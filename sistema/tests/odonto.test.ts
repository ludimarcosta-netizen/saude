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

describe("plano de tratamento odontológico (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; o: typeof import("@/server/odonto"); cid: typeof import("@/server/cidadao"); proc: string };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const [sg] = await db.select({ c: schema.sigtapProcedimento.codigo }).from(schema.sigtapProcedimento).limit(1);
    m = { db, o: await import("@/server/odonto"), cid: await import("@/server/cidadao"), proc: sg.c };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Odonto Teste ${suf}`, nascimento: "1990-05-05", sexo: "F", cns: cns("89806" + "66" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("valida numeração FDI", () => {
    for (const ok of [11, 18, 28, 36, 48, 51, 55, 85]) expect(m.o.denteValido(ok)).toBe(true);
    for (const ruim of [0, 10, 19, 29, 49, 56, 86, 90, 100]) expect(m.o.denteValido(ruim)).toBe(false);
  });
  it("cria plano, conclui procedimentos e finaliza o plano ao terminar o último", async () => {
    await m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: m.proc, dente: 16, face: "o" }, { procedimento: m.proc }] } as never);
    const [{ p, itens }] = await m.o.planosOdontoDoCidadao(m.db, ator, pac);
    expect(p.situacao).toBe("EM_ANDAMENTO");
    expect(itens.map((i) => i.face).sort()).toEqual(["O", null]);
    await m.o.finalizarProcedimentoOdonto(m.db, ator, itens[0].id);
    expect((await m.o.planosOdontoDoCidadao(m.db, ator, pac))[0].p.situacao).toBe("EM_ANDAMENTO");
    await m.o.finalizarProcedimentoOdonto(m.db, ator, itens[1].id);
    expect((await m.o.planosOdontoDoCidadao(m.db, ator, pac))[0].p.situacao).toBe("FINALIZADO");
    await expect(m.o.finalizarProcedimentoOdonto(m.db, ator, itens[1].id)).rejects.toThrow(/já encerrado/);
  });
  it("rejeita dente inválido, face sem dente, procedimento fora da SIGTAP e perfil sem permissão", async () => {
    await expect(m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: m.proc, dente: 19 }] } as never)).rejects.toThrow();
    await expect(m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: m.proc, face: "O" }] } as never)).rejects.toThrow();
    await expect(m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: "9999999999" }] } as never)).rejects.toThrow(/SIGTAP/);
    await expect(m.o.criarPlanoOdonto(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, itens: [{ procedimento: m.proc }] } as never)).rejects.toThrow(/Acesso negado/);
  });
  it("devolve o odontograma (dentes com achado) junto com o plano", async () => {
    const { planoOdontoDente } = await import("@/db/schema");
    const [{ p, dentes }] = await m.o.planosOdontoDoCidadao(m.db, ator, pac);
    expect(dentes).toEqual([]);
    await m.db.insert(planoOdontoDente).values([{ planoId: p.id, dente: 26, extraido: true }, { planoId: p.id, dente: 18, ausente: true }]);
    const [{ dentes: depois }] = await m.o.planosOdontoDoCidadao(m.db, ator, pac);
    expect(depois.map((d) => [d.dente, d.ausente, d.extraido])).toEqual([[18, true, false], [26, false, true]]);
  });
  it("odontograma: grava, atualiza e remove dente; recusa FDI inválido e plano de outro estabelecimento", async () => {
    const [{ p }] = await m.o.planosOdontoDoCidadao(m.db, ator, pac);
    await m.o.registrarDenteOdonto(m.db, ator, { planoId: p.id, dente: 26, ausente: true } as never);
    await m.o.registrarDenteOdonto(m.db, ator, { planoId: p.id, dente: 26, extraido: true, raioX: true } as never);
    let d = (await m.o.planosOdontoDoCidadao(m.db, ator, pac))[0].dentes.filter((x) => x.dente === 26);
    expect(d).toHaveLength(1);
    expect([d[0].ausente, d[0].extraido, d[0].raioX]).toEqual([false, true, true]);
    await m.o.registrarDenteOdonto(m.db, ator, { planoId: p.id, dente: 26 } as never);
    d = (await m.o.planosOdontoDoCidadao(m.db, ator, pac))[0].dentes.filter((x) => x.dente === 26);
    expect(d).toHaveLength(0);
    await expect(m.o.registrarDenteOdonto(m.db, ator, { planoId: p.id, dente: 19, ausente: true } as never)).rejects.toThrow();
    await expect(m.o.registrarDenteOdonto(m.db, { ...ator, estabelecimentoId: crypto.randomUUID() }, { planoId: p.id, dente: 16, ausente: true } as never)).rejects.toThrow(/outro estabelecimento/);
  });
  it("sextante (S1 a S6) é alternativa ao dente: grava em maiúsculas, recusa S7 e dente junto", async () => {
    await expect(m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: m.proc, sextante: "S7" }] } as never)).rejects.toThrow(/Sextante deve ser S1 a S6/);
    await expect(m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: m.proc, dente: 16, sextante: "S2" }] } as never)).rejects.toThrow(/dente ou o sextante/);
    await m.o.criarPlanoOdonto(m.db, ator, { cidadaoId: pac, itens: [{ procedimento: m.proc, sextante: " s3 " }, { procedimento: m.proc, sextante: "" }] } as never);
    const novo = (await m.o.planosOdontoDoCidadao(m.db, ator, pac)).flatMap((x) => x.itens).filter((x) => x.sextante);
    expect(novo.map((x) => x.sextante)).toEqual(["S3"]);
  });
});
