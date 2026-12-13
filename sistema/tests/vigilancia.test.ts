import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

describe("vigilância: notificação de agravos (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; v: typeof import("@/server/vigilancia") };
  let pac = "";
  let nid = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, v: await import("@/server/vigilancia") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Notifica ${suf}`, nascimento: "1990-02-02", sexo: "F" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("notifica, impede duplicidade no mesmo dia e lista", async () => {
    const n = await m.v.notificar(m.db, ator, { cidadaoId: pac, cid10: "a90", prazo: "SEMANAL", dataSintomas: hoje });
    nid = n.id;
    expect(n.cid10).toBe("A90");
    expect(n.classificacao).toBe("SUSPEITO");
    await expect(m.v.notificar(m.db, ator, { cidadaoId: pac, cid10: "A90", prazo: "SEMANAL", dataSintomas: hoje })).rejects.toThrow(/já notificado/);
    expect((await m.v.listarNotificacoes(m.db, ator)).some((x) => x.n.id === nid)).toBe(true);
  });

  it("ficha de notificação para impressão traz paciente, unidade e notificador; outra unidade não vê", async () => {
    const f = await m.v.notificacaoParaImpressao(m.db, ator, nid);
    expect([f.n.cid10, f.paciente.length > 0, f.unidade.length > 0, f.notificador.length > 0]).toEqual(["A90", true, true, true]);
    await expect(m.v.notificacaoParaImpressao(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, nid)).rejects.toThrow(/não encontrada/);
  });

  it("confirma e encerra; não reabre", async () => {
    const c = await m.v.classificar(m.db, ator, nid, "CONFIRMADO");
    expect(c.encerradaEm).not.toBeNull();
    await expect(m.v.classificar(m.db, ator, nid, "DESCARTADO")).rejects.toThrow(/encerrada/);
  });

  it("valida datas, CID e permissões", async () => {
    await expect(m.v.notificar(m.db, ator, { cidadaoId: pac, cid10: "B05", prazo: "IMEDIATA", dataSintomas: "2999-01-01" })).rejects.toThrow();
    await expect(m.v.notificar(m.db, ator, { cidadaoId: pac, cid10: "ZZ", prazo: "IMEDIATA", dataSintomas: hoje })).rejects.toThrow();
    await expect(m.v.notificar(m.db, { ...ator, perfil: "FARMACEUTICO" }, { cidadaoId: pac, cid10: "B05", prazo: "IMEDIATA", dataSintomas: hoje })).rejects.toThrow(/Acesso negado/);
    await expect(m.v.listarNotificacoes(m.db, { ...ator, perfil: "RECEPCAO" })).rejects.toThrow(/Acesso negado/);
  });
  it("investigação do caso: data entre os sintomas e hoje, resultado opcional, correção auditada, só com permissão", async () => {
    const sc = await import("@/db/schema");
    const n = await m.v.notificar(m.db, ator, { cidadaoId: pac, cid10: "A91", prazo: "IMEDIATA", dataSintomas: hoje });
    await expect(m.v.registrarInvestigacao(m.db, ator, n.id, { dataInvestigacao: "2999-01-01" })).rejects.toThrow(/futuro/);
    await expect(m.v.registrarInvestigacao(m.db, ator, n.id, { dataInvestigacao: "2000-01-01" })).rejects.toThrow(/anterior ao início dos sintomas/);
    await expect(m.v.registrarInvestigacao(m.db, ator, n.id, { dataInvestigacao: "x" })).rejects.toThrow();
    await expect(m.v.registrarInvestigacao(m.db, ator, n.id, { dataInvestigacao: hoje, resultado: "x".repeat(1001) })).rejects.toThrow(/1\.000/);
    await expect(m.v.registrarInvestigacao(m.db, { ...ator, perfil: "RECEPCAO" }, n.id, { dataInvestigacao: hoje })).rejects.toThrow(/negado/);
    await expect(m.v.registrarInvestigacao(m.db, ator, "a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6", { dataInvestigacao: hoje })).rejects.toThrow(/não encontrada/);
    const r = await m.v.registrarInvestigacao(m.db, ator, n.id, { dataInvestigacao: hoje, resultado: "  caso compatível com dengue  " });
    expect(r).toMatchObject({ investigado: true, dataInvestigacao: hoje, resultadoInvestigacao: "caso compatível com dengue" });
    const r2 = await m.v.registrarInvestigacao(m.db, ator, n.id, { dataInvestigacao: hoje, resultado: "" });
    expect(r2.resultadoInvestigacao).toBeNull();
    const [lido] = await m.db.select().from(sc.notificacao).where(eq(sc.notificacao.id, n.id));
    expect(lido.investigado).toBe(true);
  });
});
