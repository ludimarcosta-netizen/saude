import { and, eq, ilike, isNull, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao } from "@/db/schema";
import { cnsValido } from "@/lib/domain/cns";
import { cpfValido, limparDigitos } from "@/lib/domain/cpf";
import { chaveFonetica } from "@/lib/domain/fonetica";
import { exigir, type Perfil } from "./rbac";

export interface Ator {
  usuarioId: string;
  estabelecimentoId: string;
  perfil: Perfil;
}

const vazioParaUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const cidadaoSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo").max(200),
  nomeSocial: z.preprocess(vazioParaUndef, z.string().trim().max(200).optional()),
  nascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD"),
  sexo: z.enum(["F", "M", "I"]),
  cns: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined),
    z.string().refine(cnsValido, "CNS inválido").optional(),
  ),
  cpf: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined),
    z.string().refine(cpfValido, "CPF inválido").optional(),
  ),
  nomeMae: z.preprocess(vazioParaUndef, z.string().trim().max(200).optional()),
});
export type EntradaCidadao = z.input<typeof cidadaoSchema>;

export async function criarCidadao(db: Db, ator: Ator, entrada: EntradaCidadao) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = cidadaoSchema.parse(entrada);
  if (new Date(d.nascimento).getTime() > Date.now()) throw new Error("Data de nascimento no futuro");
  return db.transaction(async (tx) => {
    for (const [campo, valor] of [["cns", d.cns], ["cpf", d.cpf]] as const) {
      if (!valor) continue;
      const dup = await tx.select({ id: cidadao.id }).from(cidadao).where(and(eq(cidadao[campo], valor), isNull(cidadao.excluidoEm))).limit(1);
      if (dup.length) throw new Error(`Já existe cidadão com este ${campo.toUpperCase()}`);
    }
    const [novo] = await tx
      .insert(cidadao)
      .values({ ...d, chaveFonetica: chaveFonetica(d.nome) })
      .returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: novo.id, acao: "INCLUSAO", depois: novo });
    return novo;
  });
}

export async function buscarCidadaos(db: Db, ator: Ator, termo: string) {
  exigir(ator.perfil, "cidadao:ler");
  const q = termo.trim();
  const base = isNull(cidadao.excluidoEm);
  if (!q) return db.select().from(cidadao).where(base).orderBy(cidadao.nome).limit(50);
  const digitos = limparDigitos(q);
  const cond = digitos.length >= 6
    ? or(eq(cidadao.cns, digitos), eq(cidadao.cpf, digitos))
    : ilike(cidadao.chaveFonetica, `%${chaveFonetica(q).replace(/[%_\\]/g, "")}%`);
  return db.select().from(cidadao).where(and(base, cond)).orderBy(cidadao.nome).limit(50);
}

export async function excluirCidadao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "cidadao:excluir");
  await db.transaction(async (tx) => {
    const [antes] = await tx.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Cidadão não encontrado");
    await tx.update(cidadao).set({ excluidoEm: new Date(), ativo: false }).where(eq(cidadao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: id, acao: "EXCLUSAO", antes });
  });
}
