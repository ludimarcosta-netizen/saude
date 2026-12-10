import { describe, expect, it } from "vitest";
import { lerPatient } from "@/lib/integracoes/rnds/consulta";

describe("consulta de cidadão na RNDS: leitura do Patient (estrutura observada em homologação)", () => {
  const SIS = "http://rnds.saude.gov.br/fhir/r4/NamingSystem/";
  it("converte identificadores, nome, sexo e nascimento", () => {
    const c = lerPatient({ resourceType: "Patient", identifier: [{ system: `${SIS}cpf`, value: "52998224725" }, { system: `${SIS}cns`, value: "898000000000029" }, { system: `${SIS}cns`, value: "898000000000010" }],
      name: [{ use: "official", text: "MARIA TESTE" }], gender: "female", birthDate: "1990-05-10", telecom: [{ system: "phone", value: "62999990000" }] });
    expect(c).toEqual({ nome: "MARIA TESTE", nascimento: "1990-05-10", sexo: "F", cpf: "52998224725", cns: ["898000000000029", "898000000000010"], telefone: "62999990000" });
  });
  it("rejeita recurso que não é Patient ou sem nome", () => {
    expect(() => lerPatient({ resourceType: "OperationOutcome" })).toThrow();
    expect(() => lerPatient({ resourceType: "Patient", name: [] })).toThrow();
  });
});
