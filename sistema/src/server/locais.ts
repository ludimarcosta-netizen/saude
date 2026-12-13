import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, localChamada } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const COR_PADRAO = "#9fb6cc";

/** Locais com cor (SIGSS: cor do local de atendimento no painel de chamada). */
export async function listarLocais(db: Db, ator: Ator) {
  exigir(ator.perfil, "fila:ver");
  return db.select({ id: localChamada.id, nome: localChamada.nome, cor: localChamada.cor }).from(localChamada)
    .where(and(eq(localChamada.estabelecimentoId, ator.estabelecimentoId), isNull(localChamada.excluidoEm))).orderBy(asc(sql`lower(${localChamada.nome})`));
}

/** Cria o local ou troca a cor do que já existe com o mesmo nome (sem diferenciar maiúsculas). */
export async function salvarLocal(db: Db, ator: Ator, entrada: { nome: string; cor: string }) {
  exigir(ator.perfil, "usuario:gerir");
  const d = z.object({
    nome: z.string().trim().min(1, "Informe o nome do local").max(60),
    cor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida (use #RRGGBB)").transform((c) => c.toLowerCase()),
  }).parse(entrada);
  return db.transaction(async (tx) => {
    const [antes] = await tx.select().from(localChamada).where(and(eq(localChamada.estabelecimentoId, ator.estabelecimentoId), sql`lower(${localChamada.nome}) = ${d.nome.toLowerCase()}`));
    if (antes) {
      const [x] = await tx.update(localChamada).set({ cor: d.cor, excluidoEm: null, atualizadoEm: new Date() }).where(eq(localChamada.id, antes.id)).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "local_chamada", entidadeId: x.id, acao: "ALTERACAO", antes: { cor: antes.cor }, depois: { cor: d.cor } });
      return x;
    }
    const [x] = await tx.insert(localChamada).values({ estabelecimentoId: ator.estabelecimentoId, nome: d.nome, cor: d.cor }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "local_chamada", entidadeId: x.id, acao: "INCLUSAO", depois: { nome: d.nome, cor: d.cor } });
    return x;
  });
}

export async function excluirLocal(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "usuario:gerir");
  const [x] = await db.update(localChamada).set({ excluidoEm: new Date() }).where(and(eq(localChamada.id, z.uuid().parse(id)), eq(localChamada.estabelecimentoId, ator.estabelecimentoId), isNull(localChamada.excluidoEm))).returning();
  if (!x) throw new Error("Local não encontrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "local_chamada", entidadeId: x.id, acao: "EXCLUSAO", antes: { nome: x.nome, cor: x.cor } });
}

/** Cor do local da chamada, ou a padrão (casamento sem diferenciar maiúsculas e espaços nas pontas). */
export const corDoLocal = (cores: { nome: string; cor: string }[], local: string) => cores.find((c) => c.nome.trim().toLowerCase() === local.trim().toLowerCase())?.cor ?? COR_PADRAO;
