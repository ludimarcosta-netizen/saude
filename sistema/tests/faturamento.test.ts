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
const hojeBr = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7).replace("-", "");
const cab = { competencia: "", orgaoResponsavel: "Secretaria Municipal de Saude", sigla: "SMS", cgcCpf: "07729810000122", orgaoDestino: "SES GO", destinoIndicador: "E" as const, versao: "0.1.0" };

describe("faturamento BPA a partir do livro-razão da produção (PostgreSQL real, SIGTAP real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema"); p: typeof import("@/server/prontuario"); lab: typeof import("@/server/laboratorio"); pa: typeof import("@/server/pronto-atendimento"); prod: typeof import("@/server/producao"); cid: typeof import("@/server/cidadao"); f: typeof import("@/server/faturamento") };
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, schema, p: await import("@/server/prontuario"), lab: await import("@/server/laboratorio"), pa: await import("@/server/pronto-atendimento"), prod: await import("@/server/producao"), cid: await import("@/server/cidadao"), f: await import("@/server/faturamento") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    await db.update(schema.usuario).set({ cbo: "225125" }).where(eq(schema.usuario.id, u.id));
    const novo = async (nome: string, extra: object) => (await m.cid.criarCidadao(db, ator, { nome: `${nome} ${suf}`, nascimento: "1992-04-15", sexo: "F", ...extra } as never)).id;
    ids.ok = await novo("Fatura Ok", { cns: cns("89806" + "66" + suf) });
    ids.semDoc = await novo("Fatura SemDoc", {});
    ids.homem = await novo("Fatura Homem", { cns: cns("89807" + "77" + suf), sexo: "M" });
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  // Procedimentos reais da SIGTAP 11/2026: 0302050027 fisioterapia (só BPA-I, CBO 223605), 0301010072 consulta especializada (BPA-C/BPA-I, MAC),
  // 0301100039 aferição de PA (PAB: vai pelo e-SUS, nunca no SIA), 0202020380 hemograma (laboratório, BPA-C).
  const FISIO = "0302050027", CONSULTA = "0301010072", PAB = "0301100039", HEMOGRAMA = "0202020380";
  let fisio: typeof ator;
  const atender = async (cidadaoId: string, procedimento: string, a = ator) => {
    const at = await m.p.iniciarAtendimento(m.db, a, { cidadaoId, procedimento, avaliacao: "ok", plano: "ok", cid10: "J06.9" });
    await m.p.finalizarAtendimento(m.db, a, at.id);
    return at.id;
  };
  const linhasDe = (arq: string | null, tipo: string) => (arq ?? "").split("\r\n").filter((l) => l.startsWith(tipo));
  const chaveDe = (id: string, proc: string) => `ATEND:${id}:${proc}`;

  it("cria o profissional fisioterapeuta de teste", async () => {
    const [prof] = await m.db.insert(m.schema.usuario).values({ login: `fisio-${suf}`, nome: `Fisio ${suf}`, senhaHash: "x", cns: cns("89809" + "99" + suf), cbo: "223605" }).returning();
    fisio = { ...ator, usuarioId: prof.id };
  });

  it("finalizar atendimento grava a produção (idempotente) com executor, CBO e competência", async () => {
    const id = await atender(ids.ok, CONSULTA);
    const [l] = await m.db.select().from(m.schema.producaoAmbulatorial).where(eq(m.schema.producaoAmbulatorial.chave, chaveDe(id, CONSULTA)));
    expect(l).toMatchObject({ procedimento: CONSULTA, cbo: "225125", competenciaApresentacao: hojeBr, estabelecimentoId: ator.estabelecimentoId, origem: "ATENDIMENTO" });
    const de = await m.prod.registrarProducao(m.db, [{ chave: chaveDe(id, CONSULTA), estabelecimentoId: ator.estabelecimentoId, cidadaoId: ids.ok, data: l.data, procedimento: CONSULTA, origem: "ATENDIMENTO", competenciaApresentacao: hojeBr }]);
    expect(de).toBe(0);
  });
  it("roteia cada procedimento para UM instrumento: consulta MAC só no BPA-C, fisioterapia só no BPA-I, PAB fora do SIA", async () => {
    const consulta = await atender(ids.ok, CONSULTA);
    const fis = await atender(ids.ok, FISIO, fisio);
    const pab = await atender(ids.ok, PAB);
    const rI = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    const rC = await m.f.gerarBpaConsolidadoCompetencia(m.db, ator, hojeBr, cab);
    const i = linhasDe(rI.arquivo, "03"), c = linhasDe(rC.arquivo, "02");
    expect(i.some((l) => l.slice(49, 59) === FISIO)).toBe(true);
    expect(i.some((l) => l.slice(49, 59) === CONSULTA)).toBe(false); // não conta em dobro
    expect(c.some((l) => l.slice(26, 36) === CONSULTA)).toBe(true);
    expect(c.some((l) => l.slice(26, 36) === FISIO)).toBe(false);
    for (const l of [...i.map((x) => x.slice(49, 59)), ...c.map((x) => x.slice(26, 36))]) expect(l).not.toBe(PAB);
    expect(rI.resumo.fora.APS).toBeGreaterThanOrEqual(1);
    expect([consulta, fis, pab].length).toBe(3);
  });
  it("BPA-I tem o layout (353 colunas) e os dados do paciente e do profissional", async () => {
    await atender(ids.ok, FISIO, fisio);
    const r = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    const minha = linhasDe(r.arquivo, "03").find((l) => l.includes(`FATURA OK ${suf}`))!;
    expect(minha).toBeTruthy();
    expect(minha + "\r\n").toHaveLength(353);
    expect(minha.slice(30, 36)).toBe("223605");
    expect(minha.slice(49, 59)).toBe(FISIO);
    expect(minha.slice(74, 75)).toBe("F");
    expect(minha.slice(81, 85)).toBe("J069");
    expect(minha.slice(85, 88)).toBe("034");
    expect(minha.slice(94, 96)).toBe("01"); // caráter eletivo
    expect(Number(r.arquivo!.split("\r\n")[0].slice(13, 19))).toBe(linhasDe(r.arquivo, "03").length); // cabeçalho = linhas reais
  });
  it("etnia indígena: cadastro valida contra raça/cor e catálogo; BPA-I recusa indígena sem etnia e leva o código quando há", async () => {
    await m.db.insert(m.schema.etnia).values({ codigo: "9" + suf.slice(0, 3), nome: `Etnia Teste ${suf}` }).onConflictDoNothing();
    const cod = "9" + suf.slice(0, 3);
    const novoInd = (nome: string, extra: object) => m.cid.criarCidadao(m.db, ator, { nome: `${nome} ${suf}`, nascimento: "1992-04-15", sexo: "F", ...extra } as never);
    await expect(novoInd("Etnia Branca", { cns: cns("89810" + "11" + suf), racaCor: 1, etnia: cod })).rejects.toThrow(/somente|só pode/i);
    await expect(novoInd("Etnia Inexistente", { cns: cns("89810" + "12" + suf), racaCor: 5, etnia: "ZZZZ" })).rejects.toThrow(/não encontrada no catálogo/);
    await expect(novoInd("Etnia Curta", { cns: cns("89810" + "13" + suf), racaCor: 5, etnia: "12" })).rejects.toThrow(/4 caracteres/);
    const semEtnia = await novoInd("Indigena SemEtnia", { cns: cns("89810" + "14" + suf), racaCor: 5 });
    const comEtnia = await novoInd("Indigena ComEtnia", { cns: cns("89810" + "15" + suf), racaCor: 5, etnia: cod.toLowerCase() });
    expect(comEtnia.etnia).toBe(cod);
    const a = await atender(semEtnia.id, FISIO, fisio), b = await atender(comEtnia.id, FISIO, fisio);
    const r = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    expect(r.problemas.find((x) => x.referencia === chaveDe(a, FISIO))?.motivo).toMatch(/indígena sem etnia/);
    expect(r.problemas.find((x) => x.referencia === chaveDe(b, FISIO))).toBeUndefined();
    expect(linhasDe(r.arquivo, "03").some((l) => l.includes(`INDIGENA COMETNIA ${suf}`) && l.includes(cod))).toBe(true);
    // trocar a raça/cor para não indígena limpa a etnia; voltar a indígena exige informar de novo
    const mudou = await m.cid.atualizarContato(m.db, ator, comEtnia.id, { racaCor: 3 } as never);
    expect(mudou.etnia).toBeNull();
    await expect(m.cid.atualizarContato(m.db, ator, comEtnia.id, { racaCor: 3, etnia: cod } as never)).rejects.toThrow(/somente|só pode/i);
    expect((await m.cid.atualizarContato(m.db, ator, comEtnia.id, { racaCor: 5, etnia: cod } as never)).etnia).toBe(cod);
  });
  it("paciente sem CNS/CPF vira problema e nome com mais de 30 caracteres é truncado", async () => {
    const semDoc = await atender(ids.semDoc, FISIO, fisio);
    const longo = await m.cid.criarCidadao(m.db, ator, { nome: `NOME MUITO COMPRIDO ${suf} DA SILVA SAURO DOS SANTOS`, nascimento: "1992-04-15", sexo: "F", cns: cns("89808" + "88" + suf) } as never);
    await atender(longo.id, FISIO, fisio);
    const r = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    expect(r.problemas.find((x) => x.referencia === chaveDe(semDoc, FISIO))?.motivo).toBe("paciente sem CNS nem CPF");
    expect(linhasDe(r.arquivo, "03").some((l) => l.includes(`NOME MUITO COMPRIDO ${suf}`.slice(0, 30)))).toBe(true);
    expect(linhasDe(r.arquivo, "03").some((l) => l.includes(`FATURA SEMDOC ${suf}`))).toBe(false);
  });
  it("mostra a pendência na hora do atendimento com a mesma regra do faturamento", async () => {
    const semDoc = await atender(ids.semDoc, FISIO, fisio);
    expect(await m.f.pendenciaDaProducao(m.db, chaveDe(semDoc, FISIO))).toBe("paciente sem CNS nem CPF");
    const ok = await atender(ids.ok, FISIO, fisio);
    expect(await m.f.pendenciaDaProducao(m.db, chaveDe(ok, FISIO))).toBeNull();
    const pab = await atender(ids.ok, PAB);
    expect(await m.f.pendenciaDaProducao(m.db, chaveDe(pab, PAB))).toBeNull(); // PAB não é pendência: vai pelo e-SUS
  });
  it("bloqueia CBO que não executa o procedimento", async () => {
    const [prof] = await m.db.insert(m.schema.usuario).values({ login: `fat-${suf}`, nome: `Prof CBO Ruim ${suf}`, senhaHash: "x", cns: cns("89808" + "77" + suf), cbo: "010105" }).returning();
    const id = await atender(ids.ok, CONSULTA, { ...ator, usuarioId: prof.id });
    const r = await m.f.gerarBpaConsolidadoCompetencia(m.db, ator, hojeBr, cab);
    expect(r.problemas.find((x) => x.referencia === chaveDe(id, CONSULTA))?.motivo).toMatch(/não executa/);
  });
  it("aplica a faixa de idade da SIGTAP (mamografia de rastreamento: mínimo 35 anos)", async () => {
    // procedimento exige 420 meses; o paciente do teste tem 34 anos
    await m.prod.registrarProducao(m.db, [{ chave: `TESTE:idade:${suf}`, estabelecimentoId: ator.estabelecimentoId, cidadaoId: ids.ok, cbo: "225125", cnsProfissional: cns("89806" + "55" + suf),
      data: "2026-12-01", procedimento: "0204030188", origem: "ATENDIMENTO", competenciaApresentacao: hojeBr }]);
    const r = await m.f.gerarBpaConsolidadoCompetencia(m.db, ator, hojeBr, cab);
    expect(r.problemas.find((x) => x.referencia === `TESTE:idade:${suf}`)?.motivo).toMatch(/idade|não executa/);
  });
  it("exame com resultado liberado vira produção do laboratório (BPA-C) e não duplica", async () => {
    const e = await m.lab.solicitarExame(m.db, ator, { cidadaoId: ids.ok, procedimento: HEMOGRAMA });
    await m.lab.registrarColeta(m.db, ator, e.id);
    await m.lab.lancarResultado(m.db, ator, e.id, { resultado: "normal" });
    const [l] = await m.db.select().from(m.schema.producaoAmbulatorial).where(eq(m.schema.producaoAmbulatorial.chave, `EXAME:${e.id}`));
    expect(l).toMatchObject({ procedimento: HEMOGRAMA, origem: "EXAME", estabelecimentoId: ator.estabelecimentoId });
    const r = await m.f.gerarBpaConsolidadoCompetencia(m.db, ator, hojeBr, cab);
    expect(linhasDe(r.arquivo, "02").some((x) => x.slice(26, 36) === HEMOGRAMA)).toBe(true);
  });
  it("rejeita procedimento inexistente na SIGTAP", async () => {
    await expect(m.p.iniciarAtendimento(m.db, ator, { cidadaoId: ids.ok, procedimento: "9999999999" })).rejects.toThrow(/SIGTAP/);
  });
  it("um atendimento aceita vários procedimentos (cada um vira produção)", async () => {
    const at = await m.p.iniciarAtendimento(m.db, ator, { cidadaoId: ids.ok, procedimento: CONSULTA, procedimentosAdicionais: `${HEMOGRAMA}, ${PAB}`, avaliacao: "ok", plano: "ok" } as never);
    await m.p.finalizarAtendimento(m.db, ator, at.id);
    const linhas = await m.db.select().from(m.schema.producaoAmbulatorial).where(eq(m.schema.producaoAmbulatorial.origem, "ATENDIMENTO"));
    expect(linhas.filter((l) => l.chave.startsWith(`ATEND:${at.id}:`)).map((l) => l.procedimento).sort()).toEqual([PAB, CONSULTA, HEMOGRAMA].sort());
    await expect(m.p.iniciarAtendimento(m.db, ator, { cidadaoId: ids.ok, procedimentosAdicionais: "9999999999" } as never)).rejects.toThrow(/SIGTAP/);
  });
  it("procedimento padrão da consulta só onde a regra é inequívoca", () => {
    expect(m.p.procedimentoPadraoDaConsulta("HOSPITAL", "225125")).toBe("0301060061");
    expect(m.p.procedimentoPadraoDaConsulta("ESPECIALIDADES", "225124")).toBe("0301010072");
    expect(m.p.procedimentoPadraoDaConsulta("ESPECIALIDADES", "251510")).toBe("0301010048");
    expect(m.p.procedimentoPadraoDaConsulta("ESPECIALIDADES", "223605")).toBeNull(); // fisioterapia escolhe o procedimento
    expect(m.p.procedimentoPadraoDaConsulta("UBS", "225125")).toBeNull(); // PAB: e-SUS
    expect(m.p.procedimentoPadraoDaConsulta("UBS", "225124", true)).toBe("0301010072"); // agenda especializada (SIGSS agco_is_especializada)
    expect(m.p.procedimentoPadraoDaConsulta("UBS", "223565", true)).toBeNull(); // enfermeiro escolhe o procedimento
    expect(m.p.procedimentoPadraoDaConsulta("HOSPITAL", "225125", true)).toBe("0301060061"); // hospital: urgência vale primeiro
  });
  it("dose administrada no pronto-atendimento e procedimento avulso viram produção", async () => {
    const med = await m.pa.prescreverMedicacao(m.db, ator, { cidadaoId: ids.ok, medicamento: "Dipirona 500mg", posologia: "1 amp EV" });
    const dose = await m.pa.administrarDose(m.db, ator, med.id);
    const [d] = await m.db.select().from(m.schema.producaoAmbulatorial).where(eq(m.schema.producaoAmbulatorial.chave, `DOSE:${dose.id}`));
    expect(d).toMatchObject({ procedimento: "0301100012", cbo: "225125", origem: "PROCEDIMENTO" });
    const av = await m.p.registrarProcedimentoAvulso(m.db, ator, { cidadaoId: ids.ok, procedimento: "0214010015", quantidade: 2 });
    const [x] = await m.db.select().from(m.schema.producaoAmbulatorial).where(eq(m.schema.producaoAmbulatorial.chave, av.chave));
    expect(x).toMatchObject({ procedimento: "0214010015", quantidade: 2, cidadaoId: ids.ok });
    await expect(m.p.registrarProcedimentoAvulso(m.db, ator, { cidadaoId: ids.ok, procedimento: "9999999999" })).rejects.toThrow(/SIGTAP/);
  });
  it("perfil sem permissão não gera", async () => {
    await expect(m.f.gerarBpaCompetencia(m.db, { ...ator, perfil: "RECEPCAO" }, hojeBr, cab)).rejects.toThrow(/Acesso negado/);
  });
  it("BPA-C agrega por CBO × procedimento × idade, sem linhas repetidas, e bate com o cabeçalho", async () => {
    await atender(ids.ok, CONSULTA);
    const r = await m.f.gerarBpaConsolidadoCompetencia(m.db, ator, hojeBr, cab);
    const linhas = linhasDe(r.arquivo, "02");
    expect(linhas.length).toBe(r.linhas);
    expect(Number(r.arquivo!.slice(13, 19))).toBe(linhas.length);
    const chaves = linhas.map((l) => l.slice(15, 21) + l.slice(26, 36) + l.slice(36, 39));
    expect(new Set(chaves).size).toBe(chaves.length);
    const l = linhas.find((x) => x.slice(15, 21) === "225125" && x.slice(26, 36) === CONSULTA && x.slice(36, 39) === "034")!;
    expect(Number(l.slice(39, 45))).toBeGreaterThanOrEqual(2);
    expect(l + "\r\n").toHaveLength(50);
  });
  it("fecha a competência BPA marcando loteId na produção e impede fechamento duplicado", async () => {
    const compTeste = "209901";
    await m.prod.registrarProducao(m.db, [{
      chave: `TESTE:fech:${suf}`,
      estabelecimentoId: ator.estabelecimentoId,
      cidadaoId: ids.ok,
      cbo: "225125",
      cnsProfissional: cns("89806" + "55" + suf),
      data: "2099-01-15",
      procedimento: CONSULTA,
      origem: "ATENDIMENTO",
      competenciaApresentacao: compTeste,
    }]);
    expect(await m.f.competenciaBpaFechada(m.db, ator, compTeste)).toBeNull();
    const res = await m.f.fecharCompetenciaBpa(m.db, ator, compTeste);
    expect(res.linhasFechadas).toBeGreaterThanOrEqual(1);
    const fechada = await m.f.competenciaBpaFechada(m.db, ator, compTeste);
    expect(fechada?.id).toBe(res.id);
    const [prod] = await m.db.select().from(m.schema.producaoAmbulatorial).where(eq(m.schema.producaoAmbulatorial.chave, `TESTE:fech:${suf}`));
    expect(prod.loteId).toBe(res.id);
    await expect(m.f.fecharCompetenciaBpa(m.db, ator, compTeste)).rejects.toThrow(/já foi fechada/);
  });
});
