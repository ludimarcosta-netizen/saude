import { randomUUID } from "node:crypto";
import { z } from "zod";
import { cnsValido } from "@/lib/domain/cns";

/**
 * Registro de Imunobiológico Administrado (RIA) na rotina — Bundle tipo "document" (Composition + Immunization).
 * Modelo conferido com o exemplo oficial do guia (perfis BRRegistroImunobiologicoAdministradoRotina-2.0 e
 * BRImunobiologicoAdministrado-3.0), repositório igorevan/ria-ig (exemplo example-RIA-R.json).
 * Códigos (imunobiológico, fabricante, grupo de atendimento, estratégia, via, local) são das tabelas da RNDS:
 * a validação semântica é feita pelo servidor da RNDS, não aqui.
 */
const BASE = "http://www.saude.gov.br/fhir/r4";

export const entradaRiaSchema = z.object({
  idBundle: z.string().min(1).default(() => randomUUID()),
  idSolicitante: z.string().regex(/^\d+$/, "identificador do solicitante (BRRNDS-xxxxx) fornecido pelo DATASUS"),
  cnsPaciente: z.string().refine(cnsValido, "CNS do paciente inválido"),
  cnesEstabelecimento: z.string().regex(/^\d{7}$/, "CNES deve ter 7 dígitos"),
  cnsProfissional: z.string().refine(cnsValido, "CNS do profissional inválido"),
  cboProfissional: z.string().regex(/^\d{6}$/),
  imunobiologico: z.string().min(1),
  fabricante: z.string().min(1),
  lote: z.string().min(1),
  validadeLote: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dataAplicacao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dose: z.string().min(1),
  estrategia: z.string().min(1),
  grupoAtendimento: z.string().min(1),
  localAplicacao: z.string().min(1),
  viaAdministracao: z.string().min(1),
  condicaoMaternal: z.string().min(1), // obrigatória no perfil BRImunobiologicoAdministrado-3.0 (confirmado pelo validador da RNDS)
  dataHora: z.string().optional(), // ISO com fuso; padrão: agora
});
export type EntradaRia = z.input<typeof entradaRiaSchema>;

const coding = (system: string, code: string) => ({ coding: [{ system: `${BASE}/CodeSystem/${system}`, code }] });

export function montarBundleRia(entrada: EntradaRia) {
  const e = entradaRiaSchema.parse(entrada);
  const agora = e.dataHora ?? new Date().toISOString();
  const individuo = { identifier: { system: `${BASE}/StructureDefinition/BRIndividuo-1.0`, value: e.cnsPaciente } };
  return {
    resourceType: "Bundle",
    id: e.idBundle,
    identifier: { system: `${BASE}/NamingSystem/BRRNDS-${e.idSolicitante}`, value: e.idBundle },
    type: "document",
    timestamp: agora,
    entry: [
      {
        fullUrl: "urn:uuid:transient-0",
        resource: {
          resourceType: "Composition",
          id: "transient-0",
          meta: { profile: [`${BASE}/StructureDefinition/BRRegistroImunobiologicoAdministradoRotina-2.0`] },
          status: "final",
          type: coding("BRTipoDocumento", "RIA"),
          subject: individuo,
          date: agora,
          author: [{ identifier: { system: `${BASE}/StructureDefinition/BREstabelecimentoSaude-1.0`, value: e.cnesEstabelecimento } }],
          title: "Registro de Imunobiologico Administrado na Rotina",
          section: [{ entry: [{ reference: "urn:uuid:transient-1" }] }],
        },
      },
      {
        fullUrl: "urn:uuid:transient-1",
        resource: {
          resourceType: "Immunization",
          id: "transient-1",
          meta: { profile: [`${BASE}/StructureDefinition/BRImunobiologicoAdministrado-3.0`] },
          extension: [
            { url: `${BASE}/StructureDefinition/BRGrupoAtendimento`, valueCodeableConcept: coding("BRGrupoAtendimento", e.grupoAtendimento) },
            { url: `${BASE}/StructureDefinition/BRCondicaoMaternal`, valueCodeableConcept: coding("BRCondicaoMaternal", e.condicaoMaternal) },
          ],
          status: "completed",
          vaccineCode: coding("BRImunobiologico", e.imunobiologico),
          patient: individuo,
          occurrenceDateTime: e.dataAplicacao,
          primarySource: true,
          reportOrigin: coding("BRRegistroOrigem", "01"),
          manufacturer: { identifier: { system: `${BASE}/CodeSystem/BRFabricantePNI`, value: e.fabricante } },
          lotNumber: e.lote,
          expirationDate: e.validadeLote,
          site: coding("BRLocalAplicacao", e.localAplicacao),
          route: coding("BRViaAdministracao", e.viaAdministracao),
          performer: [{ function: coding("BRCBO", e.cboProfissional), actor: { reference: `Practitioner/${e.cnsProfissional}` } }],
          protocolApplied: [
            {
              extension: [{ url: `${BASE}/StructureDefinition/BREstrategiaVacinacao-1.0`, valueCodeableConcept: coding("BREstrategiaVacinacao", e.estrategia) }],
              doseNumberString: e.dose,
            },
          ],
        },
      },
    ],
  };
}
