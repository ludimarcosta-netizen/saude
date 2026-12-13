import { describe, expect, it } from "vitest";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import { ESQ_ATIVIDADE_COLETIVA, serializarFichaAtividadeColetiva, validarFichaAtividadeColetiva, type FichaAtividadeColetiva } from "@/lib/integracoes/esus/atividade-coletiva";

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.parse("2026-12-11T15:00:00Z");
const prof = cns("7000000000001");
const base = (): FichaAtividadeColetiva => ({
  uuidFicha: "11111111-2222-3333-4444-555555555555-0002", tbCdsOrigem: 3,
  headerTransport: { profissionalCNS: prof, cboCodigo_2002: "223208", cnes: "7743246", dataAtendimento: agora - 1000, codigoIbgeMunicipio: "5205471" },
  atividadeTipo: 6, procedimento: "0101020023", cnesLocalAtividade: "7743246", praticasEmSaude: [20, 30], temasParaSaude: [15], profissionais: [{ cnsProfissional: prof, codigoCbo2002: "223208" }], publicoAlvo: [5],
  numParticipantes: 2, numAvaliacoesAlteradas: 1, turno: 1, pseEducacao: false, pseSaude: false,
  participantes: [
    { cnsParticipante: cns("7000000000002"), dataNascimento: Date.parse("2015-05-05T12:00:00Z"), sexo: 0, avaliacaoAlterada: true, peso: 74, altura: 170, cessouHabitoFumar: true, abandonouGrupo: false, stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: 5 },
    { cpfParticipante: "52998224725", dataNascimento: Date.parse("2001-01-01T12:00:00Z"), sexo: 1, avaliacaoAlterada: false, cessouHabitoFumar: false, abandonouGrupo: true, stCidadaoNaoPossuiCpf: false },
  ],
});

describe("ficha de Atividade Coletiva (LEDI)", () => {
  it("serializa e desserializa nos ids do IDL oficial (procedimento 22, turno 23, participantes 18, PSE 27/28)", () => {
    const d = desserializar(ESQ_ATIVIDADE_COLETIVA, serializarFichaAtividadeColetiva(base(), agora)) as Record<string, unknown>;
    expect(d.procedimento).toBe("0101020023");
    expect((d.praticasEmSaude as (number | bigint)[]).map(Number)).toEqual([20, 30]); expect((d.temasParaSaude as (number | bigint)[]).map(Number)).toEqual([15]);
    expect(Number(d.atividadeTipo)).toBe(6);
    expect(Number(d.turno)).toBe(1);
    expect(Number(d.numParticipantes)).toBe(2);
    expect((d.publicoAlvo as (number | bigint)[]).map(Number)).toEqual([5]);
    expect(d.pseEducacao).toBe(false);
    const ps = d.participantes as { peso?: number; altura?: number; cessouHabitoFumar: boolean; abandonouGrupo: boolean; cpfParticipante?: string }[];
    expect(ps[0].peso).toBe(74); expect(ps[0].altura).toBe(170); expect(ps[0].cessouHabitoFumar).toBe(true);
    expect(ps[1].cpfParticipante).toBe("52998224725"); expect(ps[1].abandonouGrupo).toBe(true);
    expect((d.profissionais as { codigoCbo2002: string }[])[0].codigoCbo2002).toBe("223208");
  });
  it("recusa ficha sem público-alvo, sem participantes, com contagem errada, CPF e CNS juntos e PSE nos dois setores", () => {
    const f = base(); f.publicoAlvo = []; f.numParticipantes = 1; f.numAvaliacoesAlteradas = 0; f.participantes[1].cnsParticipante = cns("7000000000003"); f.pseEducacao = true; f.pseSaude = true;
    const e = validarFichaAtividadeColetiva(f, agora).join("|");
    for (const r of [/público-alvo não informado/, /numParticipantes/, /numAvaliacoesAlteradas/, /não ambos/, /educação ou saúde/]) expect(e).toMatch(r);
    const v = base(); v.participantes = []; v.numParticipantes = 40; v.numAvaliacoesAlteradas = 3; // o PEC exige ao menos um participante nominal
    expect(validarFichaAtividadeColetiva(v, agora).join("|")).toMatch(/sem participantes nominais/);
    const w = base(); w.numParticipantes = 1000; expect(validarFichaAtividadeColetiva(w, agora).join("|")).toMatch(/1 a 999/);
    const t = base(); t.atividadeTipo = 4; t.procedimento = "123"; t.publicoAlvo = [18]; t.turno = 7;
    const et = validarFichaAtividadeColetiva(t, agora).join("|");
    for (const r of [/só o tipo 6/, /SIGTAP/, /domínio 1–17/, /turno/]) expect(et).toMatch(r);
    const pr = base(); pr.praticasEmSaude = [20]; expect(validarFichaAtividadeColetiva(pr, agora).join("|")).toMatch(/procedimento só é aceito com a prática/);
    const sp = base(); sp.praticasEmSaude = []; delete sp.turno; expect(validarFichaAtividadeColetiva(sp, agora).join("|")).toMatch(/práticas em saúde não informadas[\s\S]*turno/);
    const tp = base(); tp.praticasEmSaude = [15]; tp.temasParaSaude = [20]; expect(validarFichaAtividadeColetiva(tp, agora).join("|")).toMatch(/práticas em saúde com código fora[\s\S]*temas para saúde com código fora/);
  });
  it("total maior que a lista nominal é válido, como no exemplo oficial", () => { const f = base(); f.numParticipantes = 5; f.numAvaliacoesAlteradas = 1; expect(validarFichaAtividadeColetiva(f, agora)).toEqual([]); });
  it("uma ficha válida não tem erros", () => { expect(validarFichaAtividadeColetiva(base(), agora)).toEqual([]); });
});

import { derivarDeMarcadores, MARCADOR_PUBLICO, MARCADOR_TEMA_PRATICA, TEMA_PRATICA } from "@/lib/integracoes/esus/atividade-coletiva";
describe("marcadores do SIGSS → domínios do PEC", () => {
  it("separa temas, práticas, público e setor; códigos existem no domínio", () => {
    const d = derivarDeMarcadores(["pratica_antropometria", "pratica_saude_bucal", "outro_procedimento", "publico_crianca6a11anos", "pse_educacao", "reuniao_outros", "inexistente"]);
    expect(d).toEqual({ temas: [15], praticas: [20, 30], publicoAlvo: [4], setor: "EDUCACAO" });
    expect(derivarDeMarcadores(["pse_saude"]).setor).toBe("SAUDE");
    for (const c of Object.values(MARCADOR_TEMA_PRATICA)) expect(TEMA_PRATICA[c]).toBeDefined();
    for (const c of Object.values(MARCADOR_PUBLICO)) expect(c >= 1 && c <= 17).toBe(true);
  });
});
