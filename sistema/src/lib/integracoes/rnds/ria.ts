import { randomUUID } from "node:crypto";
import https from "node:https";
import { z } from "zod";
import { cnsValido } from "@/lib/domain/cns";
import { lerCredencial, obterToken, type TokenRnds } from "./autenticacao";
import { RNDS_HOSTS } from "./transporte";
import type { ModoIntegracao, ResultadoEnvio } from "../tipos";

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

let cacheToken: { modo: string; token: TokenRnds } | null = null;
export async function tokenValido(modo: "homologacao" | "producao"): Promise<TokenRnds> {
  if (cacheToken && cacheToken.modo === modo && cacheToken.token.expiraEm - Date.now() > 60_000) return cacheToken.token;
  const token = await obterToken(modo, lerCredencial());
  cacheToken = { modo, token };
  return token;
}

/**
 * POST /api/fhir/r4/Bundle na RNDS. Sucesso = 201 (Id no cabeçalho location). Rejeição = 4xx com OperationOutcome:
 * as mensagens (EHR-ERRxxx) voltam em `erros` sem alteração. `uf` só é usada em produção.
 */
export async function enviarRia(modo: Exclude<ModoIntegracao, "mock">, bundle: unknown, cnsProfissional: string, uf = process.env.MUNICIPIO_UF || "GO"): Promise<ResultadoEnvio> {
  const token = await tokenValido(modo);
  const host = modo === "homologacao" ? RNDS_HOSTS.homologacao.ehr : RNDS_HOSTS.producao.ehr(uf);
  const body = JSON.stringify(bundle);
  return new Promise((resolve, reject) => {
    const req = https.request({ host, path: "/api/fhir/r4/Bundle", method: "POST", timeout: 60_000, headers: {
      "User-Agent": "saude-sistema/0.1", "Content-Type": "application/fhir+json", Accept: "application/fhir+json", "Content-Length": Buffer.byteLength(body),
      "X-Authorization-Server": `Bearer ${token.accessToken}`, Authorization: cnsProfissional } }, (res) => {
      let b = "";
      res.on("data", (c) => (b += c));
      res.on("end", () => {
        if (res.statusCode === 201) return resolve({ ok: true, modo, protocolo: String(res.headers.location ?? res.headers["content-location"] ?? ""), erros: [] });
        let erros = [`HTTP ${res.statusCode}`];
        try { const j = JSON.parse(b) as { issue?: { diagnostics?: string }[] }; erros = (j.issue ?? []).map((i) => i.diagnostics ?? "erro").slice(0, 10); if (!erros.length) erros = [`HTTP ${res.statusCode}`]; } catch { /* corpo não JSON */ }
        resolve({ ok: false, modo, erros });
      });
    });
    req.on("timeout", () => req.destroy(new Error("RNDS: timeout no envio")));
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}
