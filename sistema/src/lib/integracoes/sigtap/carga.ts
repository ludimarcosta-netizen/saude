import { readFileSync } from "node:fs";
import path from "node:path";
import { lerLayout, lerRegistros } from "./parser";

export interface TabelaSigtap {
  procedimentos: { codigo: string; nome: string; sexo: string; valorSa: number; valorSh: number; valorSp: number; competencia: string }[];
  ocupacoes: { codigo: string; nome: string }[];
  procedimentoOcupacao: { procedimento: string; ocupacao: string }[];
}

const ler = (dir: string, nome: string) => readFileSync(path.join(dir, nome), "latin1"); // arquivos do DATASUS são ISO-8859-1
const tabela = (dir: string, base: string) => lerRegistros(ler(dir, `${base}.txt`), lerLayout(ler(dir, `${base}_layout.txt`)));

/** Lê a Tabela Unificada extraída (pasta com tb_procedimento.txt, tb_ocupacao.txt, rl_procedimento_ocupacao.txt e *_layout.txt). */
export function lerTabelaSigtap(dir: string): TabelaSigtap {
  const procedimentos = tabela(dir, "tb_procedimento").map((r) => ({
    codigo: r.CO_PROCEDIMENTO, nome: r.NO_PROCEDIMENTO, sexo: r.TP_SEXO || "I",
    valorSa: Number(r.VL_SA), valorSh: Number(r.VL_SH), valorSp: Number(r.VL_SP), competencia: r.DT_COMPETENCIA,
  }));
  const ocupacoes = tabela(dir, "tb_ocupacao").map((r) => ({ codigo: r.CO_OCUPACAO, nome: r.NO_OCUPACAO }));
  const procedimentoOcupacao = tabela(dir, "rl_procedimento_ocupacao").map((r) => ({ procedimento: r.CO_PROCEDIMENTO, ocupacao: r.CO_OCUPACAO }));
  if (procedimentos.length === 0 || ocupacoes.length === 0) throw new Error("Tabela SIGTAP vazia: pasta incorreta?");
  for (const p of procedimentos) if (!/^\d{10}$/.test(p.codigo) || Number.isNaN(p.valorSa)) throw new Error(`Registro inválido em tb_procedimento: ${p.codigo}`);
  return { procedimentos, ocupacoes, procedimentoOcupacao };
}
