import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, problema, problemaEvolucao, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const SITUACOES = ["ATIVO", "LATENTE", "RESOLVIDO"] as const;
const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
export const problemaSchema = z.object({
  cidadaoId: z.uuid(),
  descricao: z.string().trim().min(3, "Descreva o problema").max(300),
  cid10: z.preprocess(vazio, z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID inválido").optional()),
  ciap: z.preprocess(vazio, z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}$/, "CIAP inválido (ex.: K86)").optional()),
  situacao: z.preprocess(vazio, z.enum(SITUACOES).default("ATIVO")),
  inicioEm: z.preprocess(vazio, z.iso.date().optional()),
  observacao: z.preprocess(vazio, z.string().trim().max(500).optional()),
});
const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

export async function registrarProblema(db: Db, ator: Ator, entrada: z.input<typeof problemaSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = problemaSchema.parse(entrada);
  if (d.inicioEm && d.inicioEm > hojeBr()) throw new Error("Início no futuro");
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Paciente inativo ou inexistente");
  const [p] = await db.insert(problema).values({ ...d, cid10: d.cid10 ? (d.cid10.length === 4 && !d.cid10.includes(".") ? `${d.cid10.slice(0, 3)}.${d.cid10[3]}` : d.cid10) : null, ciap: d.ciap ?? null, inicioEm: d.inicioEm ?? null, observacao: d.observacao ?? null, fimEm: d.situacao === "RESOLVIDO" ? hojeBr() : null, estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "problema", entidadeId: p.id, acao: "INCLUSAO", depois: { id: p.id, cidadaoId: d.cidadaoId, situacao: p.situacao } });
  return p;
}

/** Muda a situação (ativo, latente, resolvido). Resolvido grava a data de fim; reabrir limpa. */
export async function mudarSituacaoProblema(db: Db, ator: Ator, id: string, situacao: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const sit = z.enum(SITUACOES).parse(situacao);
  const [antes] = await db.select().from(problema).where(and(eq(problema.id, id), eq(problema.estabelecimentoId, ator.estabelecimentoId), isNull(problema.excluidoEm)));
  if (!antes) throw new Error("Problema não encontrado");
  if (antes.situacao === sit) throw new Error("O problema já está nesta situação");
  await db.update(problema).set({ situacao: sit, fimEm: sit === "RESOLVIDO" ? hojeBr() : null, atualizadoEm: new Date() }).where(eq(problema.id, id));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "problema", entidadeId: id, acao: "ALTERACAO", antes: { situacao: antes.situacao }, depois: { situacao: sit } });
}

/** Registra uma evolução longitudinal vinculada a um problema/condição já cadastrado (SIGSS tb_problema_evolucao). */
export async function evoluirProblema(db: Db, ator: Ator, problemaId: string, texto: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(problemaId);
  const txt = z.string().trim().min(3, "Descreva a evolução do problema (mín. 3 caracteres)").max(2000).parse(texto);
  return db.transaction(async (tx) => {
    const [pr] = await tx.select({ id: problema.id }).from(problema).where(and(eq(problema.id, problemaId), isNull(problema.excluidoEm)));
    if (!pr) throw new Error("Problema não encontrado");
    const [ev] = await tx.insert(problemaEvolucao).values({ problemaId, profissionalId: ator.usuarioId, texto: txt }).returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "problema_evolucao",
      entidadeId: ev.id,
      acao: "INCLUSAO",
      depois: { id: ev.id, problemaId },
    });
    return ev;
  });
}

export async function problemasDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const ps = await db.select().from(problema).where(and(eq(problema.cidadaoId, cidadaoId), isNull(problema.excluidoEm))).orderBy(asc(problema.situacao), desc(problema.criadoEm));
  const evs = ps.length
    ? await db.select({
      id: problemaEvolucao.id,
      problemaId: problemaEvolucao.problemaId,
      texto: problemaEvolucao.texto,
      criadoEm: problemaEvolucao.criadoEm,
      profissional: usuario.nome,
    })
        .from(problemaEvolucao)
        .innerJoin(usuario, eq(usuario.id, problemaEvolucao.profissionalId))
        .where(inArray(problemaEvolucao.problemaId, ps.map((p) => p.id)))
        .orderBy(asc(problemaEvolucao.criadoEm))
    : [];
  return ps.map((p) => ({
    ...p,
    evolucoes: evs.filter((e) => e.problemaId === p.id),
  }));
}
