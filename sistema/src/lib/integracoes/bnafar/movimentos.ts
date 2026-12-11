// Entrada, saída e dispensação do SI-BNAFAR. Layout conferido nos envios reais do sistema antigo
// e nas respostas de validação da homologação (docs/integracoes.md).
import { cpfValido } from "@/lib/domain/cpf";
import type { ItemPosicao } from "./posicao";

export type ItemMovimento = ItemPosicao & { codigoOrigem: string };
const CATMAT = /^BR\d{6,8}(U\d{4})?$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function itens(lista: ItemMovimento[]) {
  if (lista.length < 1 || lista.length > 100) throw new Error("O BNAFAR aceita de 1 a 100 itens por envio");
  return lista.map((i) => {
    if (!CATMAT.test(i.catmat)) throw new Error(`CATMAT inválido: ${i.catmat}`);
    if (!/^\d{14}$/.test(i.cnpjFabricante)) throw new Error(`CNPJ do fabricante inválido no lote ${i.lote}`);
    if (!Number.isInteger(i.quantidade) || i.quantidade <= 0) throw new Error("Quantidade deve ser inteira e positiva");
    if (i.valorUnitario !== undefined && !(i.valorUnitario > 0)) throw new Error("Valor unitário inválido");
    return { codigoOrigem: i.codigoOrigem, numero: i.catmat, tipoProduto: i.tipoProduto, lote: i.lote, dataValidade: i.validade, cnpjFabricante: i.cnpjFabricante, quantidade: i.quantidade, valorUnitario: i.valorUnitario ?? 0.01, terminologia: "CATMAT" as const };
  });
}
function cnes7(c: string) { if (!/^\d{7}$/.test(c)) throw new Error("CNES deve ter 7 dígitos"); return c; }
function data(d: string) { if (!DATA.test(d)) throw new Error("Data inválida"); return d; }

/** tipoEntrada: "E-T" transferência, etc. (códigos do manual do SI-BNAFAR). */
export function montarEntrada(cnes: string, origem: { codigoOrigem: string; cnesCnpjDistribuidor: string; dataEntrada: string; numeroDocumento: string; tipoEntrada: string }, lista: ItemMovimento[]) {
  return { estabelecimento: { cnes: cnes7(cnes), tipo: "F" as const }, caracterizacao: { ...origem, dataEntrada: data(origem.dataEntrada) }, itens: itens(lista) };
}

/** tipoSaida: "S-TR" transferência, etc. */
export function montarSaida(cnes: string, c: { codigoOrigem: string; estabelecimentoDestino: string; dataSaida: string; tipoSaida: string }, lista: ItemMovimento[]) {
  return { estabelecimento: { cnes: cnes7(cnes), tipo: "F" as const }, caracterizacao: { ...c, estabelecimentoDestino: cnes7(c.estabelecimentoDestino), dataSaida: data(c.dataSaida) }, itens: itens(lista) };
}

export type ItemDispensacao = ItemMovimento & { cid10: string; prescritor: { cns: string; cpf: string; cnes: string } };
export function montarDispensacao(cnes: string, c: { codigoOrigem: string; dataDispensacao: string }, paciente: { cpf: string; altura: number; peso: number }, lista: ItemDispensacao[]) {
  if (!cpfValido(paciente.cpf)) throw new Error("CPF do paciente inválido");
  const base = itens(lista);
  return {
    caracterizacao: { codigoOrigem: c.codigoOrigem, dataDispensacao: data(c.dataDispensacao) },
    usuarioSus: { cpf: paciente.cpf, altura: paciente.altura, peso: paciente.peso },
    estabelecimentoDispensador: { cnes: cnes7(cnes) },
    itens: base.map((b, n) => {
      const l = lista[n];
      if (!/^[A-Z]\d{2}\.?\d?$/i.test(l.cid10)) throw new Error(`CID-10 inválido: ${l.cid10}`);
      if (!cpfValido(l.prescritor.cpf)) throw new Error("CPF do prescritor inválido");
      const { terminologia: _t, valorUnitario: _v, tipoProduto, ...resto } = b;
      return { cid10: l.cid10.toUpperCase(), ...resto, tipoProduto, dataCompetenciaDispensacao: c.dataDispensacao, profissionalPrescritor: { cns: l.prescritor.cns, cpf: l.prescritor.cpf, cnesEstabelecimentoPrescritor: cnes7(l.prescritor.cnes) } };
    }),
  };
}
