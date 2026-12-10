import { z } from "zod";

const item = z.object({
  codigo_cnes: z.union([z.number(), z.string()]),
  nome_fantasia: z.string().nullable().optional(),
  nome_razao_social: z.string().nullable().optional(),
  codigo_tipo_unidade: z.union([z.number(), z.string()]).nullable().optional(),
  estabelecimento_possui_atendimento_hospitalar: z.number().nullable().optional(),
});
const resposta = z.object({ estabelecimentos: z.array(item) });

// TP_UNIDADE do CNES (códigos usados pelo sistema para decidir o módulo).
const TIPOS: Record<string, string> = {
  "1": "UBS", "2": "UBS", "4": "POLICLINICA", "5": "HOSPITAL", "7": "HOSPITAL", "15": "UNIDADE_MISTA",
  "20": "PRONTO_SOCORRO", "73": "PRONTO_SOCORRO", "36": "ESPECIALIDADES", "50": "VIGILANCIA", "70": "CAPS", "39": "APOIO_DIAGNOSTICO",
};
export type EstabelecimentoCnes = { cnes: string; nome: string; tipo: string };

/** Converte a resposta da API aberta do CNES. Código CNES sempre com 7 dígitos. */
export function lerEstabelecimentos(json: unknown): EstabelecimentoCnes[] {
  return resposta.parse(json).estabelecimentos.map((e) => {
    const cnes = String(e.codigo_cnes).padStart(7, "0");
    if (!/^\d{7}$/.test(cnes)) throw new Error(`CNES inválido: ${cnes}`);
    const nome = (e.nome_fantasia?.trim() || e.nome_razao_social?.trim() || `CNES ${cnes}`).slice(0, 120);
    return { cnes, nome, tipo: TIPOS[String(e.codigo_tipo_unidade ?? "")] ?? "OUTROS" };
  });
}

const PAGINA = 20; // a API limita a 20 itens por página
export async function buscarEstabelecimentosDoMunicipio(codigoMunicipio: string, fetchFn: typeof fetch = fetch): Promise<EstabelecimentoCnes[]> {
  if (!/^\d{6}$/.test(codigoMunicipio)) throw new Error("Código do município deve ter 6 dígitos (IBGE sem dígito verificador)");
  const todos: EstabelecimentoCnes[] = [];
  for (let offset = 0; offset < 5000; offset += PAGINA) {
    const url = `https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_municipio=${codigoMunicipio}&limit=${PAGINA}&offset=${offset}`;
    const r = await fetchFn(url, { signal: AbortSignal.timeout(20000), headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`API CNES respondeu HTTP ${r.status}`);
    const pagina = lerEstabelecimentos(await r.json());
    todos.push(...pagina);
    if (pagina.length < PAGINA) break;
  }
  return todos;
}
