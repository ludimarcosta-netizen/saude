import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acesso, auditLog, usuario } from "@/db/schema";
import { cnsValido } from "@/lib/domain/cns";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
/** CNS e CBO do profissional: ambos opcionais, mas válidos quando informados (o BPA e o e-SUS exigem). */
export const profissionalSchema = z.object({
  cns: z.preprocess(vazio, z.string().trim().refine(cnsValido, "CNS inválido").optional()),
  cbo: z.preprocess(vazio, z.string().trim().regex(/^\d{6}$/, "CBO deve ter 6 dígitos (ex.: 225125)").optional()),
});

/** Profissionais com acesso à unidade do ator. */
export async function profissionaisDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "usuario:gerir");
  return db.selectDistinct({ id: usuario.id, nome: usuario.nome, login: usuario.login, cns: usuario.cns, cbo: usuario.cbo, ativo: usuario.ativo })
    .from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id))
    .where(and(eq(acesso.estabelecimentoId, ator.estabelecimentoId), isNull(acesso.excluidoEm), isNull(usuario.excluidoEm)))
    .orderBy(asc(usuario.nome));
}

export async function atualizarProfissional(db: Db, ator: Ator, usuarioId: string, entrada: z.input<typeof profissionalSchema>) {
  exigir(ator.perfil, "usuario:gerir");
  const d = profissionalSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [a] = await tx.select({ id: acesso.id }).from(acesso).where(and(eq(acesso.usuarioId, usuarioId), eq(acesso.estabelecimentoId, ator.estabelecimentoId), isNull(acesso.excluidoEm)));
    if (!a) throw new Error("Profissional sem acesso a esta unidade");
    const [antes] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, usuarioId));
    await tx.update(usuario).set({ cns: d.cns ?? null, cbo: d.cbo ?? null, atualizadoEm: new Date() }).where(eq(usuario.id, usuarioId));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "usuario", entidadeId: usuarioId, acao: "ALTERACAO", antes, depois: { cns: d.cns ?? null, cbo: d.cbo ?? null } });
    return { cns: d.cns ?? null, cbo: d.cbo ?? null };
  });
}
