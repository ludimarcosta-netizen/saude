import { CredenciaisAusentes } from "../tipos";

/** Hosts conferidos em rnds-guia.saude.gov.br em 2026-12-10 (ver docs/integracoes.md). */
export const RNDS_HOSTS = {
  homologacao: { auth: "ehr-auth-hmg.saude.gov.br", ehr: "ehr-services.hmg.saude.gov.br" },
  producao: { auth: "ehr-auth.saude.gov.br", ehr: (uf: string) => `${uf.toLowerCase()}-ehr-services.saude.gov.br` },
} as const;

/** Monta a requisição de envio de Bundle (sem rede). Cabeçalhos conforme o guia oficial. */
export function montarRequisicaoBundle(opts: { host: string; token: string; cnsProfissional: string; bundle: unknown }) {
  if (!opts.token) throw new CredenciaisAusentes("RNDS");
  return {
    url: `https://${opts.host}/api/fhir/r4/Bundle`,
    method: "POST" as const,
    headers: {
      "Content-Type": "application/fhir+json",
      "User-Agent": "saude-sistema/0.1", // sem User-Agent o firewall da RNDS responde 403
      "X-Authorization-Server": `Bearer ${opts.token}`,
      Authorization: opts.cnsProfissional,
    },
    body: JSON.stringify(opts.bundle),
  };
}
