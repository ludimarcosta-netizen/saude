import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, triagem } from "@/db/schema";
import curvas from "@/data/oms-curvas.json";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const TIPOS_CURVA = { peso: "Peso (kg) por idade (meses)", estatura: "Estatura (cm) por idade (meses)", imc: "IMC por idade (meses)" } as const;
export type TipoCurva = keyof typeof TIPOS_CURVA;
type Ponto = number[]; // [mês, L, M, S, -3, -2, -1, 0, +1, +2, +3]
const DIAS_MES = 30.4375;

/** Escore Z pelo método LMS da OMS: z = ((x/M)^L − 1)/(L·S), ou ln(x/M)/S quando L = 0. */
export function escoreZ(x: number, l: number, m: number, s: number) {
  return l === 0 ? Math.log(x / m) / s : (Math.pow(x / m, l) - 1) / (l * s);
}
export const idadeEmMeses = (nascimento: string, em: Date) => (em.getTime() - new Date(`${nascimento}T12:00:00Z`).getTime()) / 86400000 / DIAS_MES;
export function classeZ(z: number) {
  return z < -3 ? "Muito abaixo do esperado (< -3 DP)" : z < -2 ? "Abaixo do esperado (< -2 DP)" : z <= 2 ? "Dentro do esperado" : z <= 3 ? "Acima do esperado (> +2 DP)" : "Muito acima do esperado (> +3 DP)";
}
function referencia(tipo: TipoCurva, sexo: string): Ponto[] {
  return (curvas[tipo] as Record<string, Ponto[]>)[sexo === "F" ? "F" : "M"];
}

/**
 * Gráfico de crescimento do paciente (SIGSS: Curvas de crescimento): medidas da triagem com idade em meses e escore Z contra a referência da OMS.
 * O sexo "I" ou ausente usa a curva masculina e avisa. Leitura auditada.
 */
export async function curvaCrescimento(db: Db, ator: Ator, cidadaoId: string, tipo: string) {
  exigir(ator.perfil, "prontuario:ler");
  const d = z.object({ id: z.uuid(), tipo: z.enum(["peso", "estatura", "imc"]) }).parse({ id: cidadaoId, tipo });
  const [c] = await db.select({ nome: cidadao.nome, nascimento: cidadao.nascimento, sexo: cidadao.sexo }).from(cidadao).where(and(eq(cidadao.id, d.id), isNull(cidadao.excluidoEm)));
  if (!c) throw new Error("Paciente não encontrado");
  const ref = referencia(d.tipo, c.sexo);
  const maxMes = ref[ref.length - 1][0];
  const linhas = await db.select({ em: triagem.medidaEm, peso: triagem.pesoKg, altura: triagem.alturaCm }).from(triagem).where(and(eq(triagem.cidadaoId, d.id), isNull(triagem.excluidoEm))).orderBy(asc(triagem.medidaEm));
  const vistos = new Set<string>(); // o SIGSS grava a mesma aferição na triagem e na antropometria: no gráfico vale uma por dia e valor
  const pontos = linhas.flatMap((l) => {
    const peso = l.peso ? Number(l.peso) : null, altura = l.altura ? Number(l.altura) : null;
    const valor = d.tipo === "peso" ? peso : d.tipo === "estatura" ? altura : peso && altura ? peso / Math.pow(altura / 100, 2) : null;
    const mes = idadeEmMeses(c.nascimento, l.em);
    if (valor == null || !(valor > 0) || mes < 0 || mes > maxMes) return [];
    const chave = `${l.em.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })}|${valor.toFixed(2)}`;
    if (vistos.has(chave)) return [];
    vistos.add(chave);
    const r = ref[Math.min(ref.length - 1, Math.round(mes))];
    const zs = escoreZ(valor, r[1], r[2], r[3]);
    return [{ mes: Math.round(mes * 10) / 10, valor: Math.round(valor * 100) / 100, z: Math.round(zs * 100) / 100, classe: classeZ(zs), em: l.em }];
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: d.id, acao: "LEITURA", depois: { curva: d.tipo } });
  return { nome: c.nome, nascimento: c.nascimento, sexo: c.sexo, sexoAssumido: c.sexo !== "F" && c.sexo !== "M", tipo: d.tipo, rotulo: TIPOS_CURVA[d.tipo], referencia: ref, pontos, fonte: curvas.fonte, maxMes };
}
