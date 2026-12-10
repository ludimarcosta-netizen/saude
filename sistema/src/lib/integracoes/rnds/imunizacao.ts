import { z } from "zod";
import { cnsValido } from "@/lib/domain/cns";
import type { Adaptador, ResultadoEnvio } from "../tipos";
import { CredenciaisAusentes, modoAtual } from "../tipos";

// ATENÇÃO: sistemas de identificação e perfis seguem o padrão público da RNDS, mas
// ainda NÃO foram conferidos contra o Guia de Integração/perfis BR-Core vigentes.
// Ver docs/integracoes.md.
const SISTEMA = {
  cns: "http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns",
  cnes: "http://rnds.saude.gov.br/fhir/r4/NamingSystem/cnes",
  imunobiologico: "http://www.saude.gov.br/fhir/r4/CodeSystem/BRImunobiologico",
};

export const entradaVacinaSchema = z.object({
  idRegistro: z.string().min(1),
  cnsPaciente: z.string().refine(cnsValido, "CNS inválido"),
  cnesEstabelecimento: z.string().regex(/^\d{7}$/, "CNES deve ter 7 dígitos"),
  cnsProfissional: z.string().refine(cnsValido, "CNS do profissional inválido"),
  codigoImunobiologico: z.string().min(1),
  dataAplicacao: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "data ISO 8601"),
  lote: z.string().min(1),
  dose: z.string().min(1),
});
export type EntradaVacina = z.infer<typeof entradaVacinaSchema>;

export function montarBundleImunizacao(e: EntradaVacina) {
  const v = entradaVacinaSchema.parse(e);
  return {
    resourceType: "Bundle",
    type: "transaction",
    entry: [
      {
        fullUrl: `urn:uuid:${v.idRegistro}`,
        resource: {
          resourceType: "Immunization",
          status: "completed",
          vaccineCode: { coding: [{ system: SISTEMA.imunobiologico, code: v.codigoImunobiologico }] },
          patient: { identifier: { system: SISTEMA.cns, value: v.cnsPaciente } },
          occurrenceDateTime: v.dataAplicacao,
          lotNumber: v.lote,
          performer: [{ actor: { identifier: { system: SISTEMA.cns, value: v.cnsProfissional } } }],
          location: { identifier: { system: SISTEMA.cnes, value: v.cnesEstabelecimento } },
          protocolApplied: [{ doseNumberString: v.dose }],
        },
        request: { method: "POST", url: "Immunization" },
      },
    ],
  };
}

export const rndsImunizacao: Adaptador<EntradaVacina> = {
  nome: "RNDS — Registro de Imunização",
  direcao: "ambos",
  status: "nao-implementado", // sobe para "validado-contra-esquema" quando conferido com os perfis oficiais
  async enviar(entrada): Promise<ResultadoEnvio> {
    const modo = modoAtual();
    const bundle = montarBundleImunizacao(entrada);
    if (modo === "mock") {
      return { ok: true, modo, protocolo: `MOCK-${bundle.entry[0].fullUrl.slice(9, 17)}`, erros: [] };
    }
    throw new CredenciaisAusentes("RNDS");
  },
};
