import "./env";
import https from "node:https";
import { lerCredencial, obterToken } from "../src/lib/integracoes/rnds/autenticacao";
import { montarBundleRia } from "../src/lib/integracoes/rnds/ria";

const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
if (!arg.solicitante) throw new Error("informe --solicitante=<número do BRRNDS-xxxxx do seu credenciamento>");
const bundle = montarBundleRia({
  idSolicitante: arg.solicitante,
  cnsPaciente: arg.paciente, cnsProfissional: arg.profissional, cnesEstabelecimento: arg.cnes, cboProfissional: arg.cbo ?? "225125",
  imunobiologico: arg.imuno ?? "55", fabricante: arg.fab ?? "152", lote: arg.lote ?? "TESTE001", validadeLote: arg.validade ?? "2027-12-31",
  dataAplicacao: arg.data ?? new Date().toISOString().slice(0, 10), dose: arg.dose ?? "1", estrategia: arg.estrategia ?? "1",
  grupoAtendimento: arg.grupo ?? "000703", localAplicacao: arg.local ?? "0", viaAdministracao: arg.via ?? "0", condicaoMaternal: arg.materna ?? "1",
});
const t = await obterToken("homologacao", lerCredencial());
const body = JSON.stringify(bundle);
await new Promise<void>((ok) => {
  const r = https.request({ host: "ehr-services-hmg.saude.gov.br", path: "/api/fhir/r4/Bundle", method: "POST", timeout: 60000,
    headers: { "User-Agent": "saude-sistema/0.1", "Content-Type": "application/fhir+json", Accept: "application/fhir+json", "Content-Length": Buffer.byteLength(body),
      "X-Authorization-Server": `Bearer ${t.accessToken}`, Authorization: arg.profissional } }, (res) => {
    let b = ""; res.on("data", (c) => (b += c));
    res.on("end", () => { console.log("HTTP", res.statusCode); try { console.log(JSON.stringify(JSON.parse(b), null, 1).slice(0, 4000)); } catch { console.log(b.slice(0, 1500)); } ok(); });
  });
  r.on("error", (e) => { console.log("erro", e.message); ok(); }); r.on("timeout", () => r.destroy()); r.write(body); r.end();
});
