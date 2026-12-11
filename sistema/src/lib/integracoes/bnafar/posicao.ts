// Posição de estoque do SI-BNAFAR (POST /bnafar/produto/ibge/{ibge}/posicao-estoque/).
// Layout extraído dos envios reais do sistema antigo; ver docs/integracoes.md.
export type ItemPosicao = { catmat: string; tipoProduto: string; lote: string; validade: string; cnpjFabricante: string; quantidade: number; valorUnitario?: number };
export type PosicaoEstoque = {
  estabelecimento: { cnes: string; tipo: "F" };
  caracterizacao: { codigoOrigem: string; dataPosicaoEstoque: string };
  itens: { iums: never[]; codigoOrigem: string; numero: string; tipoProduto: string; lote: string; dataValidade: string; cnpjFabricante: string; quantidade: number; valorUnitario: number; terminologia: "CATMAT" }[];
};

/** O BNAFAR exige valorUnitario (NotNull). O cadastro ainda não guarda preço: o sistema antigo enviava 0,01 em 12 mil dos itens. */
export const VALOR_UNITARIO_PADRAO = 0.01;

export function montarPosicao(cnes: string, data: string, codigoOrigem: string, itens: ItemPosicao[]): PosicaoEstoque {
  if (!/^\d{7}$/.test(cnes)) throw new Error("CNES deve ter 7 dígitos");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error("Data inválida");
  for (const i of itens) {
    if (!/^BR\d{6,8}(U\d{4})?$/.test(i.catmat)) throw new Error(`CATMAT inválido: ${i.catmat}`);
    if (!/^\d{14}$/.test(i.cnpjFabricante)) throw new Error(`CNPJ do fabricante inválido no lote ${i.lote}`);
    if (!["B", "S", "E"].includes(i.tipoProduto)) throw new Error(`Tipo de produto inválido: ${i.tipoProduto}`);
    if (!Number.isInteger(i.quantidade) || i.quantidade < 0) throw new Error("Quantidade inválida");
    if (i.valorUnitario !== undefined && !(i.valorUnitario > 0)) throw new Error("Valor unitário inválido");
  }
  return {
    estabelecimento: { cnes, tipo: "F" },
    caracterizacao: { codigoOrigem, dataPosicaoEstoque: data },
    itens: itens.map((i, n) => ({ iums: [], codigoOrigem: `${codigoOrigem}-${n + 1}`, numero: i.catmat, tipoProduto: i.tipoProduto, lote: i.lote, dataValidade: i.validade, cnpjFabricante: i.cnpjFabricante, quantidade: i.quantidade, valorUnitario: i.valorUnitario ?? VALOR_UNITARIO_PADRAO, terminologia: "CATMAT" as const })),
  };
}
