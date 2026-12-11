import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, receita, receitaItem } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const itemSchema = z.object({
  medicamento: z.string().trim().min(2, "Informe o medicamento").max(200),
  concentracao: z.string().trim().max(100).optional(),
  posologia: z.string().trim().min(2, "Informe a posologia").max(500),
  quantidade: z.coerce.number().int().min(1, "Quantidade deve ser ao menos 1").max(9999),
  produtoId: z.uuid().optional(),
});
export const receitaSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.uuid().optional(),
  validadeDias: z.coerce.number().int().min(1).max(365).default(30),
  usoContinuo: z.coerce.boolean().default(false),
  itens: z.array(itemSchema).min(1, "Inclua ao menos um medicamento").max(20),
});

export async function emitirReceita(db: Db, ator: Ator, entrada: z.input<typeof receitaSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = receitaSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  if (d.atendimentoId) {
    const [a] = await db.select({ c: atendimento.cidadaoId }).from(atendimento).where(eq(atendimento.id, d.atendimentoId));
    if (a?.c !== d.cidadaoId) throw new Error("Atendimento não pertence ao cidadão");
  }
  return db.transaction(async (tx) => {
    const [r] = await tx.insert(receita).values({ cidadaoId: d.cidadaoId, atendimentoId: d.atendimentoId, validadeDias: d.validadeDias, usoContinuo: d.usoContinuo, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, emitidaEm: new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10) }).returning();
    await tx.insert(receitaItem).values(d.itens.map((i) => ({ ...i, receitaId: r.id })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "receita", entidadeId: r.id, acao: "INCLUSAO", depois: { id: r.id, cidadaoId: d.cidadaoId, itens: d.itens.length } });
    return r;
  });
}

export async function receitasDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const rs = await db.select().from(receita).where(and(eq(receita.cidadaoId, cidadaoId), isNull(receita.excluidoEm))).orderBy(desc(receita.emitidaEm), desc(receita.criadoEm)).limit(30);
  const itens = rs.length ? await db.select().from(receitaItem).where(inArray(receitaItem.receitaId, rs.map((r) => r.id))) : [];
  return rs.map((r) => ({ r, itens: itens.filter((i) => i.receitaId === r.id) }));
}
