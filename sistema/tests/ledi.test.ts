import { describe, expect, it } from "vitest";
import { validarFichaVacinacao, requisicaoEnvioFicha, serializarFichaVacinacao, nomeArquivoEsus, TIPO_DADO_SERIALIZADO, type FichaVacinacaoMaster } from "@/lib/integracoes/esus/ledi";

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.UTC(2026, 11, 10, 15);
const dia = Date.UTC(2026, 11, 10, 12);
const base = (): FichaVacinacaoMaster => ({
  uuidFicha: "0000001-cfdd9b1b-2c4d-4759-b254-76564ec219f3", tpCdsOrigem: 3,
  headerTransport: { profissionalCNS: cns("8980000000012"), cboCodigo_2002: "225142", cnes: "0000001", dataAtendimento: dia, codigoIbgeMunicipio: "5205497" },
  vacinacoes: [{ turno: 1, cpfCidadao: "52998224725", dtNascimento: Date.UTC(1992, 3, 15), sexo: 1, localAtendimento: 1, viajante: false,
    dataHoraInicialAtendimento: dia, dataHoraFinalAtendimento: dia + 600000, stNaoPossuiCpf: false,
    vacinas: [{ imunobiologico: 33, estrategiaVacinacao: 1, dose: 1, lote: "AB-123/4", coRndsFabricante: "X", grupoAtendimento: 1, stRegistroAnterior: false, stPesquisaClinica: false, viaAdministracao: 1, localAplicacao: 1 }] }],
});

describe("LEDI ficha de vacinação", () => {
  it("aceita ficha conforme", () => expect(validarFichaVacinacao(base(), agora)).toEqual([]));
  it("exige tpCdsOrigem=3 e rejeita CNS+CPF juntos", () => {
    const f = base(); f.tpCdsOrigem = 1; f.vacinacoes[0].cnsCidadao = cns("8980000000099");
    const e = validarFichaVacinacao(f, agora);
    expect(e).toContain("tpCdsOrigem deve ser 3");
    expect(e.some((x) => x.includes("não ambos"))).toBe(true);
  });
  it("regras de registro anterior e lote", () => {
    const f = base(); const v = f.vacinacoes[0].vacinas[0]; v.lote = "a b"; v.stRegistroAnterior = true;
    const e = validarFichaVacinacao(f, agora);
    expect(e.some((x) => x.includes("dataRegistroAnterior obrigatória"))).toBe(true);
    expect(e.some((x) => x.includes("grupoAtendimento proibido"))).toBe(true);
    expect(e.some((x) => x.includes("lote com caracteres inválidos"))).toBe(true);
  });
  it("monta requisições da API e nome do arquivo; serialização travada", () => {
    expect(requisicaoEnvioFicha("https://pec", "abc", new Uint8Array()).url).toBe("https://pec/api/v1/recebimento/ficha");
    expect(nomeArquivoEsus("u")).toBe("u.esus");
    expect(TIPO_DADO_SERIALIZADO.vacinacao).toBe(14);
    expect(() => serializarFichaVacinacao(base())).toThrow(/IDL/);
  });
});
