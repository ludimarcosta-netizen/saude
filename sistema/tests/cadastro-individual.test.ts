import { describe, expect, it } from "vitest";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import { ESQ_CADASTRO_INDIVIDUAL, serializarFichaCadastroIndividual, validarFichaCadastroIndividual, type FichaCadastroIndividual } from "@/lib/integracoes/esus/cadastro-individual";

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.parse("2026-12-11T15:00:00Z");
const base = (): FichaCadastroIndividual => ({
  uuid: "11111111-2222-3333-4444-555555555555-0001", uuidFichaOriginadora: "11111111-2222-3333-4444-555555555555-0001", emSituacaoDeRua: { statusSituacaoRua: false }, informacoesSocioDemograficas: { statusDesejaInformarOrientacaoSexual: false, statusDesejaInformarIdentidadeGenero: false }, tpCdsOrigem: 3, fichaAtualizada: false, statusTermoRecusaCadastroIndividualAtencaoBasica: false,
  headerTransport: { profissionalCNS: cns("7000000000001"), cboCodigo_2002: "225125", cnes: "2382512", dataAtendimento: agora - 1000, codigoIbgeMunicipio: "5205497" },
  identificacaoUsuarioCidadao: { codigoIbgeMunicipioNascimento: "5205497", nomeCidadao: "Maria da Silva", dataNascimentoCidadao: Date.parse("1980-01-01T12:00:00Z"), sexoCidadao: 1, racaCorCidadao: 3, nacionalidadeCidadao: 1, nomeMaeCidadao: "Ana da Silva", cnsCidadao: cns("7000000000002"), stNaoPossuiCpf: true, justificativaNaoPossuiCpf: 1, telefoneCelular: "64999990000", statusEhResponsavel: true },
});

describe("ficha de Cadastro Individual (LEDI)", () => {
  it("serializa e desserializa preservando a identificação", () => {
    const f = base();
    const d = desserializar(ESQ_CADASTRO_INDIVIDUAL, serializarFichaCadastroIndividual(f, agora)) as { uuid: string; identificacaoUsuarioCidadao: { nomeCidadao: string; racaCorCidadao: number | bigint; telefoneCelular: string } };
    expect(d.uuid).toBe(f.uuid);
    expect(d.identificacaoUsuarioCidadao.nomeCidadao).toBe("Maria da Silva");
    expect(Number(d.identificacaoUsuarioCidadao.racaCorCidadao)).toBe(3);
    expect(d.identificacaoUsuarioCidadao.telefoneCelular).toBe("64999990000");
  });
  it("recusa ficha sem raça/cor, sem mãe, sem documento e com nascimento futuro", () => {
    const f = base(); const i = f.identificacaoUsuarioCidadao;
    i.racaCorCidadao = 9; i.nomeMaeCidadao = undefined; i.cnsCidadao = undefined; i.dataNascimentoCidadao = agora + 1e9;
    const e = validarFichaCadastroIndividual(f, agora).join("|");
    expect(e).toMatch(/racaCor/); expect(e).toMatch(/mãe/); expect(e).toMatch(/CPF ou CNS/); expect(e).toMatch(/nascimento/);
    expect(() => serializarFichaCadastroIndividual(f, agora)).toThrow(/Ficha inválida/);
  });
  it("exige a marca de sem-CPF quando só há CNS", () => {
    const f = base(); f.identificacaoUsuarioCidadao.stNaoPossuiCpf = false;
    expect(validarFichaCadastroIndividual(f, agora).join("|")).toMatch(/stNaoPossuiCpf/);
  });
});
