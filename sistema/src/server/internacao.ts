import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, internacao, leito } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

const opcional = <T extends z.ZodType>(s: T) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), s.optional());

export const leitoSchema = z.object({ codigo: z.string().trim().min(1).max(20).toUpperCase(), setor: z.string().trim().min(2).max(60), tipo: z.enum(["ENFERMARIA", "UTI"]).default("ENFERMARIA") });
export const admissaoSchema = z.object({
  cidadaoId: z.uuid(),
  leitoId: z.uuid(),
  carater: z.enum(["ELETIVO", "URGENCIA"]),
  cidPrincipal: z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido"),
  procedimentoSolicitado: opcional(z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos")),
  cidSecundario: opcional(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID secundário inválido")),
  cidCausasAssociadas: opcional(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID de causas associadas inválido")),
  tipoAcidente: opcional(z.enum(["TRANSITO", "TRABALHO_TIPICO", "TRABALHO_TRAJETO"])),
  clinica: opcional(z.string().trim().regex(/^\d{2}$/, "Clínica com 2 dígitos")),
  observacao: opcional(z.string().trim().max(1000)),
});
export const MOTIVOS_ALTA = ["MELHORADO", "CURADO", "TRANSFERENCIA", "EVASAO", "OBITO", "OUTROS"] as const;

export async function criarLeito(db: Db, ator: Ator, entrada: z.input<typeof leitoSchema>) {
  exigir(ator.perfil, "internacao:gerir");
  const d = leitoSchema.parse(entrada);
  const [l] = await db.insert(leito).values({ ...d, estabelecimentoId: ator.estabelecimentoId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "leito", entidadeId: l.id, acao: "INCLUSAO", depois: d });
  return l;
}

/** Mapa de leitos do estabelecimento do ator, com a internação ativa (se houver). */
export async function mapaDeLeitos(db: Db, ator: Ator) {
  exigir(ator.perfil, "internacao:ler");
  const rows = await db.select({ l: leito, i: internacao, paciente: cidadao.nome }).from(leito)
    .leftJoin(internacao, and(eq(internacao.leitoId, leito.id), eq(internacao.status, "INTERNADO")))
    .leftJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
    .where(and(eq(leito.estabelecimentoId, ator.estabelecimentoId), eq(leito.ativo, true), isNull(leito.excluidoEm)))
    .orderBy(asc(leito.setor), asc(leito.codigo));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return rows.map((r) => ({ leitoId: r.l.id, codigo: r.l.codigo, setor: r.l.setor, ocupado: !!r.i, paciente: r.paciente ?? null, internacaoId: r.i?.id ?? null }));
}

export async function internar(db: Db, ator: Ator, entrada: z.input<typeof admissaoSchema>) {
  exigir(ator.perfil, "internacao:gerir");
  const d = admissaoSchema.parse(entrada);
  if (d.procedimentoSolicitado && !(await buscarProcedimento(db, d.procedimentoSolicitado))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [l] = await tx.select().from(leito).where(and(eq(leito.id, d.leitoId), eq(leito.estabelecimentoId, ator.estabelecimentoId), eq(leito.ativo, true), isNull(leito.excluidoEm)));
    if (!l) throw new Error("Leito inexistente ou inativo neste estabelecimento");
    try {
      const [i] = await tx.insert(internacao).values({ ...d, estabelecimentoId: ator.estabelecimentoId, medicoId: ator.usuarioId }).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: i.id, acao: "INCLUSAO", depois: { id: i.id, cidadaoId: d.cidadaoId, leitoId: d.leitoId } });
      return i;
    } catch (e) {
      if ((e as { code?: string; cause?: { code?: string } }).code === "23505" || (e as { cause?: { code?: string } }).cause?.code === "23505") throw new Error("Leito ocupado ou paciente já internado");
      throw e;
    }
  });
}

export async function transferir(db: Db, ator: Ator, internacaoId: string, leitoDestinoId: string) {
  exigir(ator.perfil, "internacao:gerir");
  z.uuid().parse(leitoDestinoId);
  return db.transaction(async (tx) => {
    const [i] = await tx.select().from(internacao).where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO")));
    if (!i) throw new Error("Internação ativa não encontrada");
    const [l] = await tx.select().from(leito).where(and(eq(leito.id, leitoDestinoId), eq(leito.estabelecimentoId, ator.estabelecimentoId), eq(leito.ativo, true), isNull(leito.excluidoEm)));
    if (!l) throw new Error("Leito de destino inexistente ou inativo");
    const [ocupado] = await tx.select({ id: internacao.id }).from(internacao).where(and(eq(internacao.leitoId, leitoDestinoId), eq(internacao.status, "INTERNADO")));
    if (ocupado) throw new Error("Leito de destino ocupado");
    const [u] = await tx.update(internacao).set({ leitoId: leitoDestinoId, atualizadoEm: new Date() }).where(eq(internacao.id, internacaoId)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "ALTERACAO", antes: { leitoId: i.leitoId }, depois: { leitoId: leitoDestinoId } });
    return u;
  });
}

export async function darAlta(db: Db, ator: Ator, internacaoId: string, motivo: (typeof MOTIVOS_ALTA)[number]) {
  exigir(ator.perfil, "internacao:gerir");
  const m = z.enum(MOTIVOS_ALTA).parse(motivo);
  return db.transaction(async (tx) => {
    const [u] = await tx.update(internacao).set({ status: "ALTA", altaEm: new Date(), motivoAlta: m, atualizadoEm: new Date() })
      .where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"))).returning();
    if (!u) throw new Error("Internação ativa não encontrada");
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "ALTERACAO", antes: { status: "INTERNADO" }, depois: { status: "ALTA", motivo: m } });
    return u;
  });
}

export async function historicoInternacoes(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "internacao:ler");
  const itens = await db.select().from(internacao).where(and(eq(internacao.cidadaoId, cidadaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId))).orderBy(desc(internacao.admitidoEm)).limit(50);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: cidadaoId, acao: "LEITURA" });
  return itens;
}
