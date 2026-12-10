import { createHash } from "node:crypto";
import type { InstalacaoLedi } from "./ledi";

/** Identificação da instalação para o DadoTransporte do LEDI. Variáveis: ESUS_IBGE (7 dígitos), ESUS_CNPJ (do Fundo/entidade), ESUS_RAZAO_SOCIAL. */
export function instalacaoDoAmbiente(env: Record<string, string | undefined> = process.env): { ibge: string; instalacao: InstalacaoLedi } {
  const ibge = env.ESUS_IBGE ?? "", cnpj = (env.ESUS_CNPJ ?? "").replace(/\D/g, ""), razao = env.ESUS_RAZAO_SOCIAL ?? "";
  if (!/^\d{7}$/.test(ibge)) throw new Error("Defina ESUS_IBGE (código IBGE de 7 dígitos do município)");
  if (!/^\d{14}$/.test(cnpj)) throw new Error("Defina ESUS_CNPJ (14 dígitos)");
  if (razao.trim().length < 3) throw new Error("Defina ESUS_RAZAO_SOCIAL");
  const h = createHash("sha1").update(`saude-sistema|${cnpj}`).digest("hex"); // UUID estável por entidade
  const uuid = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
  const d = { contraChave: "Saude - 0.1.0", uuidInstalacao: uuid, cpfOuCnpj: cnpj, nomeOuRazaoSocial: razao.trim() };
  return { ibge, instalacao: { remetente: d, originadora: d, versaoFicha: { major: 8, minor: 7, revision: 5 } } };
}
