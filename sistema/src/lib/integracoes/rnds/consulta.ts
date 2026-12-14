import https from "node:https";
import { RNDS_HOSTS } from "./transporte";
import { tokenValido } from "./ria";
import type { ModoIntegracao } from "../tipos";

export interface CidadaoRnds { nome: string; nascimento: string | null; sexo: "M" | "F" | "I"; cpf: string | null; cns: string[]; telefone: string | null }

const SIS = "http://rnds.saude.gov.br/fhir/r4/NamingSystem/";

/** Converte o recurso FHIR Patient (perfil rnds-patient-1.0) para o formato do sistema. */
export function lerPatient(p: Record<string, unknown>): CidadaoRnds {
  const ids = (p.identifier as { system: string; value: string }[] | undefined) ?? [];
  const nome = (p.name as { text?: string }[] | undefined)?.[0]?.text;
  if (p.resourceType !== "Patient" || !nome) throw new Error("Resposta da RNDS não é um Patient válido");
  const g = p.gender;
  return {
    nome,
    nascimento: typeof p.birthDate === "string" ? p.birthDate : null,
    sexo: g === "male" ? "M" : g === "female" ? "F" : "I",
    cpf: ids.find((i) => i.system === `${SIS}cpf`)?.value ?? null,
    cns: ids.filter((i) => i.system === `${SIS}cns`).map((i) => i.value),
    telefone: (p.telecom as { value?: string }[] | undefined)?.[0]?.value ?? null,
  };
}

/** GET /api/fhir/r4/Patient/{CNS ou CPF}: devolve null se a RNDS não encontrar (404). */
export async function consultarPaciente(modo: Exclude<ModoIntegracao, "mock">, idPaciente: string, cnsProfissional: string, uf = process.env.MUNICIPIO_UF || "GO"): Promise<CidadaoRnds | null> {
  if (!/^\d{11}$|^\d{15}$/.test(idPaciente)) throw new Error("Informe CNS (15) ou CPF (11 dígitos)");
  const token = await tokenValido(modo);
  const host = modo === "homologacao" ? RNDS_HOSTS.homologacao.ehr : RNDS_HOSTS.producao.ehr(uf);
  return new Promise((resolve, reject) => {
    const req = https.request({ host, path: `/api/fhir/r4/Patient/${idPaciente}`, method: "GET", timeout: 30_000, headers: {
      "User-Agent": "saude-sistema/0.1", Accept: "application/fhir+json", "X-Authorization-Server": `Bearer ${token.accessToken}`, Authorization: cnsProfissional } }, (res) => {
      let b = "";
      res.on("data", (c) => (b += c));
      res.on("end", () => {
        if (res.statusCode === 404) return resolve(null);
        if (res.statusCode !== 200) return reject(new Error(`RNDS consulta falhou: HTTP ${res.statusCode}`));
        try { resolve(lerPatient(JSON.parse(b))); } catch (e) { reject(e); }
      });
    });
    req.on("timeout", () => req.destroy(new Error("RNDS: timeout na consulta")));
    req.on("error", reject);
    req.end();
  });
}
