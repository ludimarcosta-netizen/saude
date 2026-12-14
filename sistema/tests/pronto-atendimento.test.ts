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

describe("pronto-atendimento: enfermagem e medicação (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; pa: typeof import("@/server/pronto-atendimento"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, pa: await import("@/server/pronto-atendimento"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `PA Teste ${suf}`, nascimento: "1985-07-07", sexo: "F", cns: cns("89808" + "88" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra enfermagem, prescreve, administra doses e suspende", async () => {
    await m.pa.registrarEnfermagem(m.db, ator, { cidadaoId: pac, texto: "Paciente estável, sem queixas." });
    const med = await m.pa.prescreverMedicacao(m.db, ator, { cidadaoId: pac, medicamento: "Dipirona 1 g", posologia: "1 amp. a cada 6 h", via: "IV" });
    await m.pa.administrarDose(m.db, ator, med.id);
    await m.pa.administrarDose(m.db, ator, med.id);
    let v = await m.pa.prontoAtendimentoDoCidadao(m.db, ator, pac);
    expect(v.registros).toHaveLength(1);
    expect(v.medicacoes[0].doses).toHaveLength(2);
    await m.pa.suspenderMedicacao(m.db, ator, med.id);
    await expect(m.pa.administrarDose(m.db, ator, med.id)).rejects.toThrow(/suspensa/);
    await expect(m.pa.suspenderMedicacao(m.db, ator, med.id)).rejects.toThrow();
    v = await m.pa.prontoAtendimentoDoCidadao(m.db, ator, pac);
    expect(v.medicacoes[0].m.status).toBe("SUSPENSA");
  });
  it("rejeita entradas inválidas e perfis sem permissão", async () => {
    await expect(m.pa.registrarEnfermagem(m.db, ator, { cidadaoId: pac, texto: "a" })).rejects.toThrow();
    await expect(m.pa.prescreverMedicacao(m.db, ator, { cidadaoId: pac, medicamento: "", posologia: "x" })).rejects.toThrow();
    await expect(m.pa.registrarEnfermagem(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, texto: "teste de acesso" })).rejects.toThrow(/Acesso negado/);
    await expect(m.pa.prescreverMedicacao(m.db, { ...ator, perfil: "ENFERMEIRO" }, { cidadaoId: pac, medicamento: "Dipirona", posologia: "6/6h" })).rejects.toThrow(/Acesso negado/);
  });
  it("evolução de enfermagem para impressão: cronológica, filtra por período e exige registro", async () => {
    const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const x = await m.pa.evolucaoEnfermagemParaImpressao(m.db, ator, pac, { de: hoje, ate: hoje });
    expect(x.registros.length).toBeGreaterThanOrEqual(1);
    expect(x.registros.map((r) => r.r.registradoEm.getTime())).toEqual([...x.registros.map((r) => r.r.registradoEm.getTime())].sort((a, b) => a - b));
    await expect(m.pa.evolucaoEnfermagemParaImpressao(m.db, ator, pac, { de: "2001-01-01", ate: "2001-01-02" })).rejects.toThrow(/Nenhum registro/);
    await expect(m.pa.evolucaoEnfermagemParaImpressao(m.db, { ...ator, perfil: "FARMACEUTICO" }, pac)).rejects.toThrow(/negado/);
  });
});
