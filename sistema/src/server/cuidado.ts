import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acompanhamentoPrograma, auditLog, cidadao, planoCuidados } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
const txt = (n: number) => z.preprocess(vazio, z.string().trim().max(n).optional());
export const planoSchema = z.object({
  cidadaoId: z.uuid(), tipo: txt(60), letramentoFuncional: txt(120), adesaoTerapeutica: txt(120), capacidadeAutocuidado: txt(120), estagioMotivacional: txt(120),
  suporteFamiliar: txt(120), suporteSocial: txt(120), problemasEquipe: txt(500), problemasPaciente: txt(500), consideracoes: txt(1000),
  inicioEm: z.preprocess(vazio, z.iso.date().optional()),
});
export const PROGRAMAS = ["PUERICULTURA"] as const;

async function pacienteAtivo(db: Db, id: string) {
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Paciente inativo ou inexistente");
}

export async function registrarPlanoCuidados(db: Db, ator: Ator, entrada: z.input<typeof planoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = planoSchema.parse(entrada);
  if (d.inicioEm && d.inicioEm > hojeBr()) throw new Error("Início no futuro");
  await pacienteAtivo(db, d.cidadaoId);
  const [p] = await db.insert(planoCuidados).values({ ...d, inicioEm: d.inicioEm ?? hojeBr(), estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "plano_cuidados", entidadeId: p.id, acao: "INCLUSAO", depois: { id: p.id, cidadaoId: d.cidadaoId } });
  return p;
}
export async function encerrarPlanoCuidados(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const [p] = await db.update(planoCuidados).set({ fimEm: hojeBr(), atualizadoEm: new Date() }).where(and(eq(planoCuidados.id, id), eq(planoCuidados.estabelecimentoId, ator.estabelecimentoId), isNull(planoCuidados.fimEm), isNull(planoCuidados.excluidoEm))).returning();
  if (!p) throw new Error("Plano não encontrado ou já encerrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "plano_cuidados", entidadeId: id, acao: "ALTERACAO", depois: { fimEm: p.fimEm } });
}
export async function planosDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(planoCuidados).where(and(eq(planoCuidados.cidadaoId, cidadaoId), isNull(planoCuidados.excluidoEm))).orderBy(desc(planoCuidados.inicioEm));
}

export async function iniciarAcompanhamento(db: Db, ator: Ator, cidadaoId: string, programa: string) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = z.object({ cidadaoId: z.uuid(), programa: z.enum(PROGRAMAS) }).parse({ cidadaoId, programa });
  await pacienteAtivo(db, d.cidadaoId);
  try {
    const [a] = await db.insert(acompanhamentoPrograma).values({ ...d, inicioEm: hojeBr(), estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId }).returning();
    await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "acompanhamento_programa", entidadeId: a.id, acao: "INCLUSAO", depois: d });
    return a;
  } catch { throw new Error("O paciente já tem este acompanhamento em aberto"); }
}
export async function encerrarAcompanhamento(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const [a] = await db.update(acompanhamentoPrograma).set({ fimEm: hojeBr(), atualizadoEm: new Date() }).where(and(eq(acompanhamentoPrograma.id, id), eq(acompanhamentoPrograma.estabelecimentoId, ator.estabelecimentoId), isNull(acompanhamentoPrograma.fimEm), isNull(acompanhamentoPrograma.excluidoEm))).returning();
  if (!a) throw new Error("Acompanhamento não encontrado ou já encerrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "acompanhamento_programa", entidadeId: id, acao: "ALTERACAO", depois: { fimEm: a.fimEm } });
}
export async function acompanhamentosDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(acompanhamentoPrograma).where(and(eq(acompanhamentoPrograma.cidadaoId, cidadaoId), isNull(acompanhamentoPrograma.excluidoEm))).orderBy(desc(acompanhamentoPrograma.inicioEm));
}
