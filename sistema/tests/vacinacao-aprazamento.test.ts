import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);

describe("vacinação: aprazamento (próxima dose)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); vac: typeof import("@/server/vacinacao"); rel: typeof import("@/server/relatorios"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  const modo = process.env.INTEGRACOES_MODO;
  beforeAll(async () => {
    process.env.INTEGRACOES_MODO = "mock";
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, vac: await import("@/server/vacinacao"), rel: await import("@/server/relatorios"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Aprazada ${suf}`, nascimento: "1990-01-01", sexo: "F" } as never)).id;
  });
  afterAll(async () => { process.env.INTEGRACOES_MODO = modo ?? "mock"; (await import("@/db/client")).pool.end(); });

  it("grava a próxima dose, recusa data igual ou anterior à aplicação e lista a dose atrasada no relatório", async () => {
    const base = { cidadaoId: pac, imunobiologico: "55", dose: "1", lote: "L1", aplicadaEm: "1996-01-10" };
    await expect(m.vac.registrarVacina(m.db, ator, { ...base, proximaDose: "1996-01-10" })).rejects.toThrow(/depois da data de aplicação/);
    await expect(m.vac.registrarVacina(m.db, ator, { ...base, proximaDose: "1995-12-31" })).rejects.toThrow(/depois da data de aplicação/);
    const r = await m.vac.registrarVacina(m.db, ator, { ...base, proximaDose: "1996-03-01" });
    expect(r.dose.proximaDose).toBe("1996-03-01");
    const lista = await m.rel.relatorioVacinasAprazadas(m.db, ator, { de: "1996-01-01", ate: "1996-12-31" });
    const x = lista.find((l) => l.cidadaoId === pac);
    expect(x).toMatchObject({ imunobiologico: "55", proximaDose: "1996-03-01", atrasada: true });
    const fora = await m.rel.relatorioVacinasAprazadas(m.db, ator, { de: "1996-01-01", ate: "1996-02-01" });
    expect(fora.find((l) => l.cidadaoId === pac)).toBeUndefined(); // próxima dose depois do fim do período
  });
  it("some do relatório quando a dose seguinte do mesmo imunobiológico é aplicada; sem aprazamento não entra", async () => {
    await m.vac.registrarVacina(m.db, ator, { cidadaoId: pac, imunobiologico: "55", dose: "2", lote: "L2", aplicadaEm: "1996-03-05" });
    const lista = await m.rel.relatorioVacinasAprazadas(m.db, ator, { de: "1996-01-01", ate: "1996-12-31" });
    expect(lista.find((l) => l.cidadaoId === pac)).toBeUndefined();
  });
  it("relatório exige leitura de prontuário", async () => {
    await expect(m.rel.relatorioVacinasAprazadas(m.db, { ...ator, perfil: "RECEPCAO" }, { de: "1996-01-01", ate: "1996-12-31" })).rejects.toThrow(/negado/);
  });
});
