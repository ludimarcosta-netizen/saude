import { and, asc, eq, gte, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, filaInternacao } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
export const filaSchema = z.object({
  cidadaoId: z.uuid("Escolha o paciente"),
  observacao: z.preprocess(vazio, z.string().trim().max(500).optional()),
  emObservacao: z.coerce.boolean().default(false),
});
const SITUACOES = ["AGUARDANDO", "INTERNADO", "EXCLUIDO"] as const;

export async function incluirNaFila(db: Db, ator: Ator, entrada: z.input<typeof filaSchema>) {
  exigir(ator.perfil, "internacao:gerir");
  const d = filaSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  const [ja] = await db.select({ id: filaInternacao.id }).from(filaInternacao).where(and(eq(filaInternacao.cidadaoId, d.cidadaoId), eq(filaInternacao.estabelecimentoId, ator.estabelecimentoId), eq(filaInternacao.situacao, "AGUARDANDO"), isNull(filaInternacao.excluidoEm)));
  if (ja) throw new Error("Paciente já está na fila de internação");
  const [f] = await db.insert(filaInternacao).values({ ...d, observacao: d.observacao ?? null, estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "fila_internacao", entidadeId: f.id, acao: "INCLUSAO", depois: { cidadaoId: d.cidadaoId } });
  return f;
}

async function mudar(db: Db, ator: Ator, id: string, depois: Partial<typeof filaInternacao.$inferInsert>, acao: string) {
  exigir(ator.perfil, "internacao:gerir");
  z.uuid().parse(id);
  const [f] = await db.update(filaInternacao).set({ ...depois, atualizadoEm: new Date() })
    .where(and(eq(filaInternacao.id, id), eq(filaInternacao.estabelecimentoId, ator.estabelecimentoId), eq(filaInternacao.situacao, "AGUARDANDO"), isNull(filaInternacao.excluidoEm))).returning();
  if (!f) throw new Error("Registro não está aguardando internação");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "fila_internacao", entidadeId: id, acao: "ALTERACAO", depois: { acao } });
  return f;
}
export const marcarInternado = (db: Db, ator: Ator, id: string) => mudar(db, ator, id, { situacao: "INTERNADO" }, "INTERNADO");
export const excluirDaFila = (db: Db, ator: Ator, id: string) => mudar(db, ator, id, { situacao: "EXCLUIDO" }, "EXCLUIDO");
export const alternarObservacao = async (db: Db, ator: Ator, id: string) => {
  exigir(ator.perfil, "internacao:gerir");
  const [f] = await db.select().from(filaInternacao).where(and(eq(filaInternacao.id, id), eq(filaInternacao.estabelecimentoId, ator.estabelecimentoId)));
  if (!f) throw new Error("Registro não encontrado");
  return mudar(db, ator, id, { emObservacao: !f.emObservacao }, "OBSERVACAO");
};

export async function listarFila(db: Db, ator: Ator, f: { situacao?: string; de?: string; ate?: string; q?: string } = {}) {
  exigir(ator.perfil, "internacao:ler");
  const sit = (SITUACOES as readonly string[]).includes(f.situacao ?? "") ? f.situacao! : "AGUARDANDO";
  const cond = [eq(filaInternacao.estabelecimentoId, ator.estabelecimentoId), eq(filaInternacao.situacao, sit), isNull(filaInternacao.excluidoEm)];
  if (f.de && /^\d{4}-\d{2}-\d{2}$/.test(f.de)) cond.push(gte(filaInternacao.criadoEm, new Date(`${f.de}T00:00:00-03:00`)));
  if (f.ate && /^\d{4}-\d{2}-\d{2}$/.test(f.ate)) cond.push(lt(filaInternacao.criadoEm, new Date(new Date(`${f.ate}T00:00:00-03:00`).getTime() + 86400000)));
  const itens = await db.select({ f: filaInternacao, nome: cidadao.nome }).from(filaInternacao).innerJoin(cidadao, eq(cidadao.id, filaInternacao.cidadaoId)).where(and(...cond)).orderBy(asc(filaInternacao.criadoEm)).limit(200);
  const q = (f.q ?? "").trim().toLowerCase();
  return q ? itens.filter((x) => x.nome.toLowerCase().includes(q)) : itens;
}
