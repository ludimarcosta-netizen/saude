import { describe, expect, it } from "vitest";
import { montarBundleRia, type EntradaRia } from "@/lib/integracoes/rnds/ria";

const base: EntradaRia = {
  idSolicitante: "12345", cnsPaciente: "898000000000029", cnsProfissional: "898000000000010", cnesEstabelecimento: "2382512", cboProfissional: "225125",
  imunobiologico: "55", fabricante: "152", lote: "L1", validadeLote: "2027-12-31", dataAplicacao: "2026-12-10", dose: "1", estrategia: "1", grupoAtendimento: "000703", localAplicacao: "0", viaAdministracao: "0", condicaoMaternal: "1",
};
describe("RIA rotina (modelo do guia oficial)", () => {
  it("gera Bundle tipo document com Composition RIA e Immunization 3.0 ligados", () => {
    const b = montarBundleRia(base) as { type: string; identifier: { system: string }; entry: { fullUrl: string; resource: Record<string, unknown> }[] };
    expect(b.type).toBe("document");
    expect(b.identifier.system).toBe("http://www.saude.gov.br/fhir/r4/NamingSystem/BRRNDS-12345");
    type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const [comp, imu] = b.entry.map((e) => e.resource) as [R, R];
    expect(comp.resourceType).toBe("Composition");
    expect(comp.type.coding[0].code).toBe("RIA");
    expect(comp.section[0].entry[0].reference).toBe(b.entry[1].fullUrl);
    expect(imu.meta.profile[0]).toMatch(/BRImunobiologicoAdministrado-3\.0$/);
    expect(imu.extension.map((x: { url: string }) => x.url.split("/").pop())).toEqual(["BRGrupoAtendimento", "BRCondicaoMaternal"]); // exigência do validador da RNDS
    expect(imu.performer[0].actor.reference).toBe("Practitioner/898000000000010");
    expect(imu.patient.identifier.value).toBe("898000000000029");
  });
  it("rejeita CNS inválido, CNES inválido e solicitante não numérico", () => {
    expect(() => montarBundleRia({ ...base, cnsPaciente: "123" })).toThrow();
    expect(() => montarBundleRia({ ...base, cnesEstabelecimento: "12" })).toThrow();
    expect(() => montarBundleRia({ ...base, idSolicitante: "abc" })).toThrow();
  });
});
