import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, protocoloRisco, triagem } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

// Faixas fisiologicamente plausíveis: barram erro de digitação (ex.: 800 kg), não fazem diagnóstico.
// Aceita vírgula decimal ("70,5"), que é o que o formulário sugere.
const vazio = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : typeof v === "string" ? v.trim().replace(",", ".") : v);
const num = (min: number, max: number, msg: string) => z.preprocess(vazio, z.coerce.number().min(min, msg).max(max, msg).optional());
const inteiro = (min: number, max: number, msg: string) => z.preprocess(vazio, z.coerce.number().int().min(min, msg).max(max, msg).optional());
export const triagemSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.uuid().optional(),
  pesoKg: num(0.3, 400, "Peso entre 0,3 e 400 kg"),
  alturaCm: num(20, 250, "Altura entre 20 e 250 cm"),
  temperaturaC: num(30, 45, "Temperatura entre 30 e 45 °C"),
  paSistolica: inteiro(40, 300, "PA sistólica entre 40 e 300"),
  paDiastolica: inteiro(20, 200, "PA diastólica entre 20 e 200"),
  frequenciaCardiaca: inteiro(20, 300, "FC entre 20 e 300"),
  frequenciaRespiratoria: inteiro(4, 100, "FR entre 4 e 100"),
  saturacaoO2: inteiro(30, 100, "Saturação entre 30 e 100"),
  glicemia: inteiro(10, 1500, "Glicemia entre 10 e 1500"),
  glicemiaTipo: z.preprocess(vazio, z.coerce.number().int().min(0, "Tipo de glicemia inválido").max(3, "Tipo de glicemia inválido").optional()),
  perimetroCefalicoCm: num(15, 70, "Perímetro cefálico entre 15 e 70 cm"),
  cinturaCm: num(20, 300, "Cintura entre 20 e 300 cm"),
  quadrilCm: num(20, 300, "Quadril entre 20 e 300 cm"),
  reguaDor: inteiro(0, 10, "Régua de dor entre 0 e 10"),
  risco: z.preprocess(vazio, z.enum(["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"]).optional()),
  observacao: z.string().trim().max(1000).optional(),
  protocoloCodigo: z.preprocess(vazio, z.string().regex(/^\d{2}$/, "Protocolo inválido").optional()),
  discriminadores: z.preprocess((v) => (Array.isArray(v) ? v : v === undefined || v === "" ? [] : [v]), z.array(z.string().trim().min(1).max(200)).max(30, "Discriminadores demais").default([])),
}).refine((d) => d.glicemiaTipo === undefined || d.glicemia !== undefined, { message: "Informe a glicemia para registrar o tipo" })
  .refine((d) => (d.paSistolica === undefined) === (d.paDiastolica === undefined), { message: "Informe as duas pressões (sistólica e diastólica)" })
  .refine((d) => d.paSistolica === undefined || d.paDiastolica === undefined || d.paSistolica > d.paDiastolica, { message: "Sistólica deve ser maior que a diastólica" })
  .refine((d) => Object.entries(d).some(([k, v]) => !["cidadaoId", "atendimentoId", "observacao", "risco", "protocoloCodigo", "discriminadores", "glicemiaTipo"].includes(k) && v !== undefined), { message: "Informe ao menos uma medida" });

export async function registrarTriagem(db: Db, ator: Ator, entrada: z.input<typeof triagemSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = triagemSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  const s = (v?: number) => (v === undefined ? null : String(v));
  if (d.discriminadores.length && !d.protocoloCodigo) throw new Error("Escolha o protocolo de classificação dos discriminadores");
  if (d.protocoloCodigo) {
    const [pr] = await db.select().from(protocoloRisco).where(eq(protocoloRisco.codigo, d.protocoloCodigo));
    if (!pr) throw new Error("Protocolo de classificação não encontrado");
    const validos = new Set([...pr.vermelho, ...pr.laranja, ...pr.amarelo, ...pr.verde, ...pr.azul]);
    const estranho = d.discriminadores.find((x) => !validos.has(x));
    if (estranho) throw new Error(`Discriminador "${estranho.slice(0, 40)}" não pertence ao protocolo ${pr.nome}`);
  }
  return db.transaction(async (tx) => {
    const [t] = await tx.insert(triagem).values({
      cidadaoId: d.cidadaoId, atendimentoId: d.atendimentoId, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, medidaEm: new Date(),
      pesoKg: s(d.pesoKg), alturaCm: s(d.alturaCm), temperaturaC: s(d.temperaturaC), paSistolica: d.paSistolica ?? null, paDiastolica: d.paDiastolica ?? null,
      frequenciaCardiaca: d.frequenciaCardiaca ?? null, frequenciaRespiratoria: d.frequenciaRespiratoria ?? null, saturacaoO2: d.saturacaoO2 ?? null, glicemia: d.glicemia ?? null, glicemiaTipo: d.glicemia === undefined ? null : d.glicemiaTipo ?? null,
      perimetroCefalicoCm: s(d.perimetroCefalicoCm), cinturaCm: s(d.cinturaCm), quadrilCm: s(d.quadrilCm), reguaDor: d.reguaDor ?? null, risco: d.risco ?? null, observacao: d.observacao || null, protocoloCodigo: d.protocoloCodigo ?? null, sintomas: d.discriminadores.length ? [...new Set(d.discriminadores)].join(" # ") : null,
    }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "triagem", entidadeId: t.id, acao: "INCLUSAO", depois: { id: t.id, cidadaoId: d.cidadaoId } });
    return t;
  });
}

export async function triagensDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(triagem).where(and(eq(triagem.cidadaoId, cidadaoId), isNull(triagem.excluidoEm))).orderBy(desc(triagem.medidaEm)).limit(10);
}

/** IMC (kg/m²) com uma casa; nulo se faltar peso ou altura. */
export function imc(pesoKg: string | number | null, alturaCm: string | number | null): number | null {
  const p = Number(pesoKg), a = Number(alturaCm) / 100;
  return p > 0 && a > 0 ? Math.round((p / (a * a)) * 10) / 10 : null;
}

/** Protocolos de classificação de risco (52), com os discriminadores de cada cor, para a tela da triagem. */
export async function protocolosDeRisco(db: Db, ator: Ator) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(protocoloRisco).orderBy(protocoloRisco.codigo);
}
