import { describe, expect, it } from "vitest";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import { ESQ_CADASTRO_DOMICILIAR, serializarFichaCadastroDomiciliar, validarFichaCadastroDomiciliar, type FichaCadastroDomiciliar } from "@/lib/integracoes/esus/cadastro-domiciliar";

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.parse("2026-12-11T15:00:00Z");
const base = (): FichaCadastroDomiciliar => ({
  uuid: "11111111-2222-3333-4444-555555555555-0001", uuidFichaOriginadora: "11111111-2222-3333-4444-555555555555-0001", tpCdsOrigem: 3, fichaAtualizada: false, statusTermoRecusa: false, tipoDeImovel: 1, tipoEndereco: 3, condicaoMoradia: { localizacao: 83, situacaoMoradiaPosseTerra: 75 },
  headerTransport: { profissionalCNS: cns("7000000000001"), cboCodigo_2002: "225125", cnes: "2382512", dataAtendimento: agora - 1000, codigoIbgeMunicipio: "5205497" },
  enderecoLocalPermanencia: { nomeLogradouro: "Rua A", numero: "10", bairro: "Centro", cep: "75828000", codigoIbgeMunicipio: "5205497", numeroDneUf: "10", tipoLogradouroNumeroDne: "081" },
  familias: [{ dataNascimentoResponsavel: Date.parse("1980-01-01T12:00:00Z"), numeroCnsResponsavel: cns("7000000000002"), numeroMembrosFamilia: 3, numeroProntuario: "123" }],
});

describe("ficha de Cadastro Domiciliar (LEDI)", () => {
  it("serializa e desserializa endereço e famílias", () => {
    const d = desserializar(ESQ_CADASTRO_DOMICILIAR, serializarFichaCadastroDomiciliar(base(), agora)) as { enderecoLocalPermanencia: { nomeLogradouro: string }; familias: { numeroProntuario: string }[] };
    expect(d.enderecoLocalPermanencia.nomeLogradouro).toBe("Rua A");
    expect(d.familias[0].numeroProntuario).toBe("123");
  });
  it("recusa endereço incompleto, família sem responsável identificado e CEP ruim", () => {
    const f = base(); f.enderecoLocalPermanencia.bairro = ""; f.enderecoLocalPermanencia.cep = "123"; f.enderecoLocalPermanencia.tipoLogradouroNumeroDne = ""; f.familias[0].numeroCnsResponsavel = undefined;
    const e = validarFichaCadastroDomiciliar(f, agora).join("|");
    expect(e).toMatch(/bairro/); expect(e).toMatch(/CEP/); expect(e).toMatch(/DNE/); expect(e).toMatch(/CNS ou CPF/);
    expect(() => serializarFichaCadastroDomiciliar(f, agora)).toThrow(/Ficha inválida/);
  });
});
