import { describe, expect, it } from "vitest";
import { montarBundleImunizacao, rndsImunizacao, entradaVacinaSchema } from "@/lib/integracoes/rnds/imunizacao";
import { lerCnesXml } from "@/lib/integracoes/cnes/parser";
import { lerLayout, lerRegistros } from "@/lib/integracoes/sigtap/parser";
import { cnsValido } from "@/lib/domain/cns";

function cnsProvisorio(base14: string): string {
  const soma = [...base14].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
  for (let d = 0; d < 10; d++) if ((soma + d) % 11 === 0) return base14 + d;
  throw new Error("sem dígito");
}
const base = { idRegistro: "11111111-2222-3333-4444-555555555555", cnesEstabelecimento: "1234567",
  codigoImunobiologico: "33", dataAplicacao: "2026-12-01", lote: "L123", dose: "1" };

describe("RNDS imunização", () => {
  const cns = cnsProvisorio("89800000000123");
  it("gera Bundle FHIR com os identificadores", () => {
    const b = montarBundleImunizacao({ ...base, cnsPaciente: cns, cnsProfissional: cns });
    expect(b.resourceType).toBe("Bundle");
    expect(b.entry[0].resource.resourceType).toBe("Immunization");
    expect(cnsValido(b.entry[0].resource.patient.identifier.value)).toBe(true);
  });
  it("rejeita CNS inválido", () => {
    expect(entradaVacinaSchema.safeParse({ ...base, cnsPaciente: "123", cnsProfissional: cns }).success).toBe(false);
  });
  it("mock responde ok; homologação sem credenciais falha explicitamente", async () => {
    const e = { ...base, cnsPaciente: cns, cnsProfissional: cns };
    expect((await rndsImunizacao.enviar!(e)).ok).toBe(true);
    process.env.INTEGRACOES_MODO = "homologacao";
    await expect(rndsImunizacao.enviar!(e)).rejects.toThrow(/Credenciais/);
    delete process.env.INTEGRACOES_MODO;
  });
});

describe("CNES / SIGTAP", () => {
  it("lê XML CNES sintético", () => {
    const r = lerCnesXml(`<cnes><estabelecimento><codigo>1234567</codigo><nome>UBS Teste</nome>
      <profissionais><profissional><cns>1</cns><nome>Fulano</nome><cbo>225125</cbo></profissional></profissionais>
      </estabelecimento></cnes>`);
    expect(r[0].cnes).toBe("1234567");
    expect(r[0].profissionais[0].cbo).toBe("225125");
  });
  it("lê largura fixa dirigida por layout", () => {
    const layout = lerLayout("Coluna,Tamanho,Inicio,Fim,Tipo\nCO_PROCEDIMENTO,10,1,10,VARCHAR2\nNO_PROCEDIMENTO,5,11,15,VARCHAR2");
    expect(lerRegistros("0301010072CONSU\n", layout)[0]).toEqual({ CO_PROCEDIMENTO: "0301010072", NO_PROCEDIMENTO: "CONSU" });
  });
});

import { montarRequisicaoBundle } from "@/lib/integracoes/rnds/transporte";
describe("RNDS transporte", () => {
  it("monta cabeçalhos do guia e exige token", () => {
    const r = montarRequisicaoBundle({ host: "h", token: "t", cnsProfissional: "123", bundle: {} });
    expect(r.url).toBe("https://h/api/fhir/r4/Bundle");
    expect(r.headers["X-Authorization-Server"]).toBe("Bearer t");
    expect(() => montarRequisicaoBundle({ host: "h", token: "", cnsProfissional: "1", bundle: {} })).toThrow(/Credenciais/);
  });
});
