import { readFileSync } from "node:fs";
import path from "node:path";
import { lerLayout, lerRegistros } from "./parser";

export interface TabelaSigtap {
  procedimentos: {
    codigo: string; nome: string; sexo: string; valorSa: number; valorSh: number; valorSp: number; competencia: string;
    financiamento: string; idadeMinMeses: number; idadeMaxMeses: number; qtMaxima: number; registros: string[]; exigencias: string[];
  }[];
  ocupacoes: { codigo: string; nome: string }[];
  procedimentoOcupacao: { procedimento: string; ocupacao: string }[];
}

const ler = (dir: string, nome: string) => readFileSync(path.join(dir, nome), "latin1"); // arquivos do DATASUS são ISO-8859-1
const tabela = (dir: string, base: string) => lerRegistros(ler(dir, `${base}.txt`), lerLayout(ler(dir, `${base}_layout.txt`)));

/** Detalhes da SIGTAP que mudam a validação da linha de produção (tb_detalhe). */
export const DETALHES_RELEVANTES = ["009", "012", "021", "034", "036", "038", "048"];

const agrupar = (pares: { procedimento: string; valor: string }[], aceitos?: string[]) => {
  const m = new Map<string, string[]>();
  for (const { procedimento, valor } of pares) if (!aceitos || aceitos.includes(valor)) m.set(procedimento, [...(m.get(procedimento) ?? []), valor]);
  return m;
};

/** Lê a Tabela Unificada extraída (pasta com tb_procedimento.txt, tb_ocupacao.txt, rl_procedimento_ocupacao.txt e *_layout.txt). */
export function lerTabelaSigtap(dir: string): TabelaSigtap {
  const registros = agrupar(tabela(dir, "rl_procedimento_registro").map((r) => ({ procedimento: r.CO_PROCEDIMENTO, valor: r.CO_REGISTRO })));
  const exigencias = agrupar(tabela(dir, "rl_procedimento_detalhe").map((r) => ({ procedimento: r.CO_PROCEDIMENTO, valor: r.CO_DETALHE })), DETALHES_RELEVANTES);
  const procedimentos = tabela(dir, "tb_procedimento").map((r) => ({
    codigo: r.CO_PROCEDIMENTO, nome: r.NO_PROCEDIMENTO, sexo: r.TP_SEXO || "I",
    valorSa: Number(r.VL_SA), valorSh: Number(r.VL_SH), valorSp: Number(r.VL_SP), competencia: r.DT_COMPETENCIA,
    financiamento: r.CO_FINANCIAMENTO, idadeMinMeses: Number(r.VL_IDADE_MINIMA), idadeMaxMeses: Number(r.VL_IDADE_MAXIMA), qtMaxima: Number(r.QT_MAXIMA_EXECUCAO),
    registros: registros.get(r.CO_PROCEDIMENTO) ?? [], exigencias: exigencias.get(r.CO_PROCEDIMENTO) ?? [],
  }));
  const ocupacoes = tabela(dir, "tb_ocupacao").map((r) => ({ codigo: r.CO_OCUPACAO, nome: r.NO_OCUPACAO }));
  const procedimentoOcupacao = tabela(dir, "rl_procedimento_ocupacao").map((r) => ({ procedimento: r.CO_PROCEDIMENTO, ocupacao: r.CO_OCUPACAO }));
  if (procedimentos.length === 0 || ocupacoes.length === 0) throw new Error("Tabela SIGTAP vazia: pasta incorreta?");
  for (const p of procedimentos) if (!/^\d{10}$/.test(p.codigo) || Number.isNaN(p.valorSa)) throw new Error(`Registro inválido em tb_procedimento: ${p.codigo}`);
  return { procedimentos, ocupacoes, procedimentoOcupacao };
}
