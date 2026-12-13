import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("internação hospitalar (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; i: typeof import("@/server/internacao"); cid: typeof import("@/server/cidadao") };
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, i: await import("@/server/internacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    ids.l1 = (await m.i.criarLeito(db, ator, { codigo: `T1-${suf}`, setor: "Clínica Médica" })).id;
    ids.l2 = (await m.i.criarLeito(db, ator, { codigo: `T2-${suf}`, setor: "Clínica Médica" })).id;
    ids.p1 = (await m.cid.criarCidadao(db, ator, { nome: `Interna Um ${suf}`, nascimento: "1980-01-01", sexo: "M" } as never)).id;
    ids.p2 = (await m.cid.criarCidadao(db, ator, { nome: `Interna Dois ${suf}`, nascimento: "1981-01-01", sexo: "F" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  const adm = (cidadaoId: string, leitoId: string) => ({ cidadaoId, leitoId, carater: "URGENCIA" as const, cidPrincipal: "J18.9" });

  it("interna, bloqueia leito ocupado e paciente já internado", async () => {
    const i = await m.i.internar(m.db, ator, adm(ids.p1, ids.l1));
    ids.int = i.id;
    expect(i.status).toBe("INTERNADO");
    await expect(m.i.internar(m.db, ator, adm(ids.p2, ids.l1))).rejects.toThrow(/ocupado/);
    await expect(m.i.internar(m.db, ator, adm(ids.p1, ids.l2))).rejects.toThrow(/ocupado|já internado/);
  });

  it("guarda CID secundário, causa externa e clínica; rejeita valores inválidos", async () => {
    await expect(m.i.internar(m.db, ator, { ...adm(ids.p2, ids.l2), cidSecundario: "XX" } as never)).rejects.toThrow(/secundário/);
    await expect(m.i.internar(m.db, ator, { ...adm(ids.p2, ids.l2), tipoAcidente: "RAIO" } as never)).rejects.toThrow();
    const i2 = await m.i.internar(m.db, ator, { ...adm(ids.p2, ids.l2), cidSecundario: "i10", tipoAcidente: "TRANSITO", clinica: "03", observacao: "" } as never);
    expect([i2.cidSecundario, i2.tipoAcidente, i2.clinica, i2.observacao]).toEqual(["I10", "TRANSITO", "03", null]);
    await m.i.darAlta(m.db, ator, i2.id, "CURADO");
  });
  it("alta com tipo de saída do SIH: óbito exige causa; permanência não dá alta; grava diagnóstico da alta", async () => {
    const i3 = await m.i.internar(m.db, ator, adm(ids.p2, ids.l2));
    await expect(m.i.darAlta(m.db, ator, i3.id, "23")).rejects.toThrow(/permanência/);
    await expect(m.i.darAlta(m.db, ator, i3.id, "41")).rejects.toThrow(/causa da morte/);
    await expect(m.i.darAlta(m.db, ator, i3.id, "99")).rejects.toThrow(/inválido/);
    const u = await m.i.darAlta(m.db, ator, i3.id, "41", { tipoObito: "2", cidCausaMorte: "i46.9", cidPrincipal: "J18.9", observacao: "" } as never);
    expect([u.status, u.motivoAlta, u.motivoSaidaSih, u.tipoObito, u.cidCausaMorte, u.cidPrincipalAlta]).toEqual(["ALTA", "OBITO", "41", 2, "I46.9", "J18.9"]);
    const i4 = await m.i.internar(m.db, ator, adm(ids.p2, ids.l2));
    const v = await m.i.darAlta(m.db, ator, i4.id, "12", { tipoObito: "1", cidCausaMorte: "I46.9" } as never);
    expect([v.motivoAlta, v.motivoSaidaSih, v.tipoObito, v.cidCausaMorte]).toEqual(["MELHORADO", "12", null, null]); // dados de óbito só valem em óbito
  });
  it("lista de internados e transferência do profissional responsável", async () => {
    const { db } = m; const schema = await import("@/db/schema");
    const [med] = await db.insert(schema.usuario).values({ login: `med-${suf}`, senhaHash: "x", nome: `Médico ${suf}` }).returning();
    const [naoMed] = await db.insert(schema.usuario).values({ login: `enf-${suf}`, senhaHash: "x", nome: `Enf ${suf}` }).returning();
    await db.insert(schema.acesso).values([{ usuarioId: med.id, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" }, { usuarioId: naoMed.id, estabelecimentoId: ator.estabelecimentoId, perfil: "ENFERMEIRO" }]);
    const lista = await m.i.internadosDaUnidade(db, ator);
    const meu = lista.find((x) => x.internacaoId === ids.int)!;
    expect([meu.paciente.startsWith("Interna Um"), meu.idade >= 40, meu.dias >= 1]).toEqual([true, true, true]);
    expect(meu.prontuario).toBeNull(); // sem número de prontuário definido
    const cidM = await import("@/server/cidadao");
    await cidM.definirNumeroProntuario(db, ator, { cidadaoId: meu.cidadaoId, numero: `${suf}-3` });
    expect((await m.i.internadosDaUnidade(db, ator)).find((x) => x.internacaoId === ids.int)!.prontuario).toBe(`${suf}-3`);
    expect((await m.i.medicosDaUnidade(db, ator)).some((x) => x.id === med.id)).toBe(true);
    await expect(m.i.transferirResponsavel(db, ator, ids.int, naoMed.id)).rejects.toThrow(/não é médico/);
    await m.i.transferirResponsavel(db, ator, ids.int, med.id);
    expect((await m.i.internadosDaUnidade(db, ator)).find((x) => x.internacaoId === ids.int)!.medicoId).toBe(med.id);
    await expect(m.i.transferirResponsavel(db, { ...ator, perfil: "RECEPCAO" }, ids.int, med.id)).rejects.toThrow(/negado/);
  });
  it("laudo de AIH para impressão traz paciente, médico, CIDs e unidade; outra unidade não vê", async () => {
    const x = await m.i.laudoAihParaImpressao(m.db, ator, ids.int);
    expect([x.i.cidPrincipal, x.paciente.startsWith("Interna Um"), x.medico.length > 0, x.unidade.length > 0, x.leito.length > 0]).toEqual(["J18.9", true, true, true, true]);
    await expect(m.i.laudoAihParaImpressao(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, ids.int)).rejects.toThrow(/não encontrada/);
  });
  it("mapa de leitos mostra a ocupação", async () => {
    const mapa = await m.i.mapaDeLeitos(m.db, ator);
    expect(mapa.find((x) => x.leitoId === ids.l1)?.ocupado).toBe(true);
    expect(mapa.find((x) => x.leitoId === ids.l2)?.ocupado).toBe(false);
  });

  it("transfere, e libera o leito de origem", async () => {
    await m.i.transferir(m.db, ator, ids.int, ids.l2);
    const mapa = await m.i.mapaDeLeitos(m.db, ator);
    expect(mapa.find((x) => x.leitoId === ids.l1)?.ocupado).toBe(false);
    expect(mapa.find((x) => x.leitoId === ids.l2)?.ocupado).toBe(true);
  });

  it("dá alta uma única vez e libera o leito", async () => {
    const a = await m.i.darAlta(m.db, ator, ids.int, "MELHORADO");
    expect(a.status).toBe("ALTA");
    await expect(m.i.darAlta(m.db, ator, ids.int, "MELHORADO")).rejects.toThrow(/não encontrada/);
    await m.i.internar(m.db, ator, adm(ids.p2, ids.l2));
  });

  it("valida CID, procedimento e RBAC", async () => {
    await expect(m.i.internar(m.db, ator, { ...adm(ids.p1, ids.l1), cidPrincipal: "XX" })).rejects.toThrow();
    await expect(m.i.internar(m.db, ator, { ...adm(ids.p1, ids.l1), procedimentoSolicitado: "9999999999" })).rejects.toThrow(/SIGTAP/);
    await expect(m.i.internar(m.db, { ...ator, perfil: "RECEPCAO" }, adm(ids.p1, ids.l1))).rejects.toThrow(/Acesso negado/);
    await expect(m.i.mapaDeLeitos(m.db, { ...ator, perfil: "RECEPCAO" })).rejects.toThrow(/Acesso negado/);
  });
  it("guarda os campos do laudo de AIH e o responsável; recusa responsável inativo ou inexistente; o laudo impresso traz tudo", async () => {
    const sc = await import("@/db/schema");
    const resp = (await m.cid.criarCidadao(m.db, ator, { nome: `Responsável ${suf}`, nascimento: "1960-01-01", sexo: "F" } as never)).id;
    const [inat] = await m.db.insert(sc.cidadao).values({ nome: `Resp Inativo ${suf}`, chaveFonetica: "RI", nascimento: "1961-01-01", sexo: "M", ativo: false }).returning();
    const leito = (await m.i.criarLeito(m.db, ator, { codigo: `T3-${suf}`, setor: "Clínica Médica" })).id;
    const paciente = (await m.cid.criarCidadao(m.db, ator, { nome: `Interna Tres ${suf}`, nascimento: "1982-02-02", sexo: "M" } as never)).id;
    await expect(m.i.internar(m.db, ator, { ...adm(paciente, leito), responsavelId: inat.id })).rejects.toThrow(/Responsável inativo/);
    await expect(m.i.internar(m.db, ator, { ...adm(paciente, leito), responsavelId: "x" } as never)).rejects.toThrow(/Responsável inválido/);
    await expect(m.i.internar(m.db, ator, { ...adm(paciente, leito), sintomas: "x".repeat(1001) } as never)).rejects.toThrow();
    const i = await m.i.internar(m.db, ator, { ...adm(paciente, leito), responsavelId: resp, sintomas: " febre e tosse ", justificativaInternacao: "pneumonia grave", resultadosProvas: "RX com consolidação", diagnosticoInicial: "Pneumonia" } as never);
    expect(i).toMatchObject({ responsavelId: resp, sintomas: "febre e tosse", justificativaInternacao: "pneumonia grave", resultadosProvas: "RX com consolidação", diagnosticoInicial: "Pneumonia" });
    const l = await m.i.laudoAihParaImpressao(m.db, ator, i.id);
    expect(l.responsavel?.nome).toBe(`Responsável ${suf}`);
    expect(l.i.sintomas).toBe("febre e tosse");
    await m.i.darAlta(m.db, ator, i.id, "CURADO");
  });
});
