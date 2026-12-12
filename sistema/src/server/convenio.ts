import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, convenio } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
export const convenioSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome").max(120),
  codigoAns: z.preprocess(vazio, z.string().trim().regex(/^\d{6}$/, "Código ANS tem 6 dígitos").optional()),
  restrito: z.coerce.boolean().default(false),
  usoHospitalar: z.coerce.boolean().default(false),
});

export async function cadastrarConvenio(db: Db, ator: Ator, entrada: z.input<typeof convenioSchema>) {
  exigir(ator.perfil, "usuario:gerir");
  const d = convenioSchema.parse(entrada);
  try {
    const [c] = await db.insert(convenio).values({ ...d, codigoAns: d.codigoAns ?? null }).returning();
    await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "convenio", entidadeId: c.id, acao: "INCLUSAO", depois: { nome: c.nome } });
    return c;
  } catch { throw new Error("Já existe convênio com este nome"); }
}
export async function alternarConvenio(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "usuario:gerir");
  z.uuid().parse(id);
  const [c] = await db.select().from(convenio).where(and(eq(convenio.id, id), isNull(convenio.excluidoEm)));
  if (!c) throw new Error("Convênio não encontrado");
  await db.update(convenio).set({ ativo: !c.ativo, atualizadoEm: new Date() }).where(eq(convenio.id, id));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "convenio", entidadeId: id, acao: "ALTERACAO", antes: { ativo: c.ativo }, depois: { ativo: !c.ativo } });
}
export async function listarConvenios(db: Db, ator: Ator) {
  exigir(ator.perfil, "cidadao:ler");
  return db.select().from(convenio).where(isNull(convenio.excluidoEm)).orderBy(desc(convenio.ativo), asc(convenio.nome));
}
