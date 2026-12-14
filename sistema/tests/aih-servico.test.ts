import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";

process.loadEnvFile(".env");
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const t = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((t + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
// mês remoto derivado do relógio (1 mês a cada segundo, ciclo de ~1000 anos): isola o lote do acúmulo de altas do banco de teste
const k = Math.floor(Date.now() / 1000) % 12000;
const mesAlta = new Date(Date.UTC(1900 + Math.floor(k / 12), k % 12, 10, 12));
const seguinte = new Date(Date.UTC(1900 + Math.floor((k + 1) / 12), (k + 1) % 12, 1));
const comp = `${seguinte.getUTCFullYear()}${String(seguinte.getUTCMonth() + 1).padStart(2, "0")}`; // competência de apresentação: o mês seguinte ao da alta
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const CNS1 = cns("89804" + "44" + suf);
const aihNum = (b: string) => { const b12 = ("5226" + b).slice(0, 4) + "1" + b.padStart(7, "0").slice(-7); const r = Number(b12) % 11; return b12 + String(r === 10 ? 0 : r); };
const hojeStr = new Date().toISOString().slice(0, 10);
const dados = (n: string) => ({
  numeroAih: n, orgaoEmissor: "M520547001", municipioHospital: "520547", especialidade: "03", dataEmissao: hojeStr, procedimentoRealizado: "0303010010",
  motivoSaida: "12", docMedicoSolicitante: "52998224725", docMedicoResponsavel: "708604155363490", docDiretorClinico: "708604155363490", docAutorizador: "11144477735", telefone: "62991234567", cboProfissional: "225125",
  racaCor: "03" as const, tipoLogradouro: "081", logradouro: "Rua das Flores", numeroEndereco: "10", bairro: "Centro", municipioResidencia: "520547", uf: "go", prontuario: "P1", nomeResponsavel: "Maria Silva",
});

describe("AIH a partir da internação (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; a: typeof import("@/server/aih"); i: typeof import("@/server/internacao"); cid: typeof import("@/server/cidadao"); s: typeof import("@/db/schema") };
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, a: await import("@/server/aih"), i: await import("@/server/internacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    ids.l = (await m.i.criarLeito(db, ator, { codigo: `AIH-${suf}`, setor: "Clínica" })).id;
    ids.p = (await m.cid.criarCidadao(db, ator, { nome: `Paciente Aih ${suf}`, nascimento: "1970-01-01", sexo: "M", cns: CNS1, nomeMae: "Mae Aih" } as never)).id;
    ids.q = (await m.cid.criarCidadao(db, ator, { nome: `Paciente Sem Dados ${suf}`, nascimento: "1971-01-01", sexo: "F", cns: cns("89803" + "33" + suf), nomeMae: "Mae X" } as never)).id;
    ids.l2 = (await m.i.criarLeito(db, ator, { codigo: `AIH2-${suf}`, setor: "Clínica" })).id;
    ids.i1 = (await m.i.internar(db, ator, { cidadaoId: ids.p, leitoId: ids.l, carater: "URGENCIA", cidPrincipal: "J18.9" })).id;
    ids.i2 = (await m.i.internar(db, ator, { cidadaoId: ids.q, leitoId: ids.l2, carater: "ELETIVO", cidPrincipal: "I10" })).id;
    await m.i.darAlta(db, ator, ids.i1, "MELHORADO");
    await m.i.darAlta(db, ator, ids.i2, "CURADO");
    await db.update((await import("@/db/schema")).internacao).set({ altaEm: mesAlta }).where(inArray((await import("@/db/schema")).internacao.id, [ids.i1, ids.i2]));
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("valida os dados e exige permissão de faturamento", async () => {
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados("123") })).rejects.toThrow();
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(aihNum(suf)), numeroAih: "5226000000012" })).rejects.toThrow(/inválido/);
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(aihNum(suf)), docAutorizador: "52998224725" })).rejects.toThrow(/diferentes/);
    await expect(m.a.salvarDadosAih(m.db, { ...ator, perfil: "RECEPCAO" }, ids.i1, dados(aihNum(suf)))).rejects.toThrow(/negado/);
  });

  it("prontuário da AIH em branco usa o número do prontuário do paciente na unidade; sem número nem prontuário informado, recusa", async () => {
    const cid = await import("@/server/cidadao");
    const sem = { ...dados(aihNum(`${suf}1`)), prontuario: undefined };
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i2, sem as never)).rejects.toThrow(/Informe o prontuário/);
    await cid.definirNumeroProntuario(m.db, ator, { cidadaoId: ids.q, numero: `${suf}-7` });
    const r = await m.a.salvarDadosAih(m.db, ator, ids.i2, sem as never);
    expect(r.prontuario).toBe(`${suf}-7`);
    const [outra] = await m.db.select().from((await import("@/db/schema")).aih).where(eq((await import("@/db/schema")).aih.internacaoId, ids.i2));
    expect(outra.prontuario).toBe(`${suf}-7`);
    await m.db.delete((await import("@/db/schema")).aih).where(eq((await import("@/db/schema")).aih.internacaoId, ids.i2)); // a internação 2 é a "incompleta" do teste do lote
  });

  it("gera o lote: internação completa vira registro de 1800 colunas; incompleta vira pendência", async () => {
    await m.a.salvarDadosAih(m.db, ator, ids.i1, dados(aihNum(suf)));
    const r = await m.a.gerarLoteAih(m.db, ator, comp, 1);
    const meu = r.itens.find((x) => x.internacaoId === ids.i1)!;
    expect(meu.registro).toHaveLength(1800);
    expect(meu.registro.slice(43, 56)).toBe(aihNum(suf));
    expect(meu.registro.slice(1529, 1540)).toBe("62991234567");
    expect(meu.registro.slice(489, 490)).toBe("5"); // tipo de documento: ignorado
    expect(meu.registro.slice(249, 253)).toBe("J189");
    expect(meu.registro.slice(181, 183)).toBe("02"); // caráter urgência
    expect(meu.registro.slice(501, 516)).toBe(CNS1);
    expect(meu.registro.slice(630, 632)).toBe("GO");
    expect(r.pendencias.find((p) => p.internacaoId === ids.i2)?.motivo).toMatch(/não preenchidos/);
    expect(r.arquivo.endsWith("\r\n")).toBe(true);
  });

  it("procedimentos secundários ocupam os slots 2..9 do registro (principal fica no slot 1)", async () => {
    await m.a.salvarDadosAih(m.db, ator, ids.i1, dados(aihNum(suf)));
    await expect(m.a.definirProcedimentosSecundarios(m.db, ator, ids.i1, [{ procedimento: "0303010010", quantidade: 1 }])).rejects.toThrow(/repetido/);
    await expect(m.a.definirProcedimentosSecundarios(m.db, ator, ids.i1, [{ procedimento: "9999999999", quantidade: 1 }])).rejects.toThrow(/SIGTAP/);
    expect(await m.a.definirProcedimentosSecundarios(m.db, ator, ids.i1, [{ procedimento: "0301060061", quantidade: 2 }])).toBe(1);
    const r = await m.a.gerarLoteAih(m.db, ator, comp, 1);
    const reg = r.itens.find((x) => x.internacaoId === ids.i1)!.registro;
    expect(reg).toHaveLength(1800);
    expect(reg.slice(717, 727)).toBe("0303010010"); // slot 1
    expect(reg.slice(796, 806)).toBe("0301060061"); // slot 2 (posição 797)
    expect(reg.slice(806, 809)).toBe("002");
  });
  it("paciente indígena sem etnia vira pendência da AIH; com etnia o código vai no registro (posição 491)", async () => {
    const sc = m.s;
    await m.db.insert(sc.etnia).values({ codigo: "8" + suf.slice(0, 3), nome: `Etnia AIH ${suf}` }).onConflictDoNothing();
    const cod = "8" + suf.slice(0, 3);
    await m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(aihNum(suf)), racaCor: "05" as never });
    const [int] = await m.db.select({ c: sc.internacao.cidadaoId }).from(sc.internacao).where(eq(sc.internacao.id, ids.i1));
    await m.db.update(sc.cidadao).set({ racaCor: 5, etnia: null }).where(eq(sc.cidadao.id, int.c));
    const sem = await m.a.gerarLoteAih(m.db, ator, comp, 1);
    expect(sem.pendencias.find((x) => x.internacaoId === ids.i1)?.motivo).toMatch(/indígena sem etnia/);
    expect(sem.itens.find((x) => x.internacaoId === ids.i1)).toBeUndefined();
    await m.db.update(sc.cidadao).set({ etnia: cod }).where(eq(sc.cidadao.id, int.c));
    const com = await m.a.gerarLoteAih(m.db, ator, comp, 1);
    expect(com.itens.find((x) => x.internacaoId === ids.i1)!.registro.slice(490, 494)).toBe(cod);
    await m.a.salvarDadosAih(m.db, ator, ids.i1, dados(aihNum(suf))); // volta ao estado dos demais testes
    await m.db.update(sc.cidadao).set({ racaCor: 3, etnia: null }).where(eq(sc.cidadao.id, int.c));
  });
  it("sem motivo de saída informado, usa o tipo de saída registrado na alta", async () => {
    const { motivoSaida: _m, ...semMotivo } = dados(aihNum(suf));
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, semMotivo)).rejects.toThrow(/motivo de saída/i); // alta antiga (sem tipo SIH)
    await m.db.update(m.s.internacao).set({ motivoSaidaSih: "12" }).where(eq(m.s.internacao.id, ids.i1));
    const r = await m.a.salvarDadosAih(m.db, ator, ids.i1, semMotivo);
    expect(r.motivoSaida).toBe("12");
  });
  it("atualiza em vez de duplicar e rejeita competência inválida", async () => {
    const n = aihNum(suf);
    const r = await m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(n), bairro: "Setor Sul" });
    expect(r.bairro).toBe("Setor Sul");
    await expect(m.a.gerarLoteAih(m.db, ator, "202613", 1)).rejects.toThrow(/inválida/);
  });
  it("o lote leva no máximo 999 AIH (contador de 3 dígitos): o excedente sai no lote seguinte, sem repetição", async () => {
    const lote1 = await m.a.gerarLoteAih(m.db, ator, comp, 1);
    expect(lote1.totalNoPeriodo).toBe(2);
    expect(lote1.lotes).toBe(1);
    const lote2 = await m.a.gerarLoteAih(m.db, ator, comp, 2); // não há excedente: lote 2 vazio
    expect(lote2.itens).toHaveLength(0);
    expect(lote2.pendencias).toHaveLength(0);
    expect(m.a.MAX_AIH_LOTE).toBe(999);
  });
  it("valida DV de CPF/CNS dos profissionais, recusa emissão anterior à internação e lista faixas da unidade", async () => {
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(aihNum(suf)), docDiretorClinico: "12345678900" })).rejects.toThrow(/inválido/);
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(aihNum(suf)), dataEmissao: "2020-01-01" })).rejects.toThrow(/anterior à data da internação/);
    await m.a.cadastrarFaixaAih(m.db, ator, { prefixo: "52261", seqInicio: 10, seqFim: 15 });
    const faixas = await m.a.listarFaixasAih(m.db, ator);
    expect(faixas.some((f) => f.prefixo === "52261" && f.disponiveis >= 6 && f.ativa)).toBe(true);
  });
});
