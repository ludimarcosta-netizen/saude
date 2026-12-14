import type { Db } from "@/db/client";
import { producaoAmbulatorial } from "@/db/schema";
import { formatarDataNoFuso } from "@/lib/domain/data-hora";

/**
 * Produção ambulatorial: o que o município apresenta ao SIA (BPA). O roteamento abaixo vem da própria SIGTAP e foi conferido
 * contra o que o município de fato faturou em 09/2026 (docs/fluxos-producao.md): o hospital reproduz 99,9% das unidades faturadas.
 */
export type Instrumento = "BPA-C" | "BPA-I" | "APS" | "OUTRO" | "LOCAL" | "DESCONHECIDO";

export interface RegraSigtap { codigo: string; financiamento: string; registros: string[] }

/** Código de controle interno (0098…): existia no sistema antigo, não é procedimento da SIGTAP e nunca vai ao SIA. */
export const ehCodigoLocal = (codigo: string) => codigo.startsWith("0098");

export function instrumentoDe(codigo: string, p: RegraSigtap | null): Instrumento {
  if (ehCodigoLocal(codigo)) return "LOCAL";
  if (!p) return "DESCONHECIDO";
  if (p.financiamento === "01") return "APS"; // PAB: o município reporta pelo e-SUS APS (SISAB), não pelo SIA
  if (p.registros.includes("01")) return "BPA-C";
  if (p.registros.includes("02")) return "BPA-I";
  return "OUTRO"; // AIH, APAC, RAAS ou só e-SUS: instrumento próprio
}

/** Competência (AAAAMM) e data (AAAA-MM-DD) de uma data, no fuso configurado do município. */
export const competenciaDe = (d: Date): string => formatarDataNoFuso(d).slice(0, 7).replace("-", "");
export const dataBrasilia = (d: Date): string => formatarDataNoFuso(d);

export interface NovaProducao {
  chave: string; // identifica o fato gerador (idempotência): ATEND:<id>:<proc>, EXAME:<id>, LEG:<fonte>:<id>
  estabelecimentoId: string;
  cidadaoId: string | null;
  profissionalId?: string | null;
  cnsProfissional?: string | null;
  cbo?: string | null;
  data: string; // AAAA-MM-DD
  procedimento: string;
  quantidade?: number;
  cid10?: string | null;
  origem: string;
  competenciaApresentacao: string; // AAAAMM
}

/** Grava produção de forma idempotente (mesma chave não duplica). Pode rodar dentro de uma transação. */
export async function registrarProducao(db: Db, linhas: NovaProducao[]): Promise<number> {
  if (linhas.length === 0) return 0;
  let n = 0;
  for (let i = 0; i < linhas.length; i += 2000) {
    const r = await db.insert(producaoAmbulatorial).values(linhas.slice(i, i + 2000).map((l) => ({ ...l, quantidade: l.quantidade ?? 1 })))
      .onConflictDoNothing({ target: producaoAmbulatorial.chave }).returning({ id: producaoAmbulatorial.id });
    n += r.length;
  }
  return n;
}

/** Idade completa em meses na data do atendimento (a SIGTAP limita idade em meses). */
export function idadeEmMeses(nascimento: string, data: string): number {
  const [a, m, d] = [Number(nascimento.slice(0, 4)), Number(nascimento.slice(5, 7)), Number(nascimento.slice(8, 10))];
  const [A, M, D] = [Number(data.slice(0, 4)), Number(data.slice(5, 7)), Number(data.slice(8, 10))];
  return (A - a) * 12 + (M - m) - (D < d ? 1 : 0);
}
