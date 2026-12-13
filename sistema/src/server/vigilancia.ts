import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, notificacao, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { descricoesCid } from "./catalogo-diagnostico";
import { exigir } from "./rbac";

export const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

export const notificacaoSchema = z.object({
  cidadaoId: z.uuid(),
  cid10: z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido"),
  prazo: z.enum(["IMEDIATA", "SEMANAL"]),
  dataSintomas: data,
  dataNotificacao: data.optional(),
  observacao: z.string().trim().max(2000).default(""),
}).refine((d) => d.dataSintomas <= (d.dataNotificacao ?? hoje()), { message: "Data dos sintomas posterior à notificação" })
  .refine((d) => (d.dataNotificacao ?? hoje()) <= hoje(), { message: "Data da notificação no futuro" });

export const investigacaoSchema = z.object({
  dataInvestigacao: data,
  resultado: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(1000, "Resultado: até 1.000 caracteres").optional()),
});

/** Registra (ou corrige) a investigação do caso: data (entre o início dos sintomas e hoje) e resultado. Auditada. */
export async function registrarInvestigacao(db: Db, ator: Ator, id: string, entrada: z.input<typeof investigacaoSchema>) {
  exigir(ator.perfil, "vigilancia:notificar");
  z.uuid().parse(id);
  const d = investigacaoSchema.parse(entrada);
  if (d.dataInvestigacao > hoje()) throw new Error("Data da investigação no futuro");
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(notificacao).where(and(eq(notificacao.id, id), eq(notificacao.estabelecimentoId, ator.estabelecimentoId), isNull(notificacao.excluidoEm)));
    if (!a) throw new Error("Notificação não encontrada");
    if (d.dataInvestigacao < a.dataSintomas) throw new Error("A investigação não pode ser anterior ao início dos sintomas");
    const [u] = await tx.update(notificacao).set({ investigado: true, dataInvestigacao: d.dataInvestigacao, resultadoInvestigacao: d.resultado ?? null, atualizadoEm: new Date() }).where(eq(notificacao.id, id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "notificacao", entidadeId: id, acao: "ALTERACAO", antes: { investigado: a.investigado, dataInvestigacao: a.dataInvestigacao }, depois: { investigado: true, dataInvestigacao: d.dataInvestigacao } });
    return u;
  });
}

export const CLASSIFICACOES = ["SUSPEITO", "CONFIRMADO", "DESCARTADO"] as const;

export async function notificar(db: Db, ator: Ator, entrada: z.input<typeof notificacaoSchema>) {
  exigir(ator.perfil, "vigilancia:notificar");
  const d = notificacaoSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    try {
      const [n] = await tx.insert(notificacao).values({ ...d, dataNotificacao: d.dataNotificacao ?? hoje(), estabelecimentoId: ator.estabelecimentoId, notificadorId: ator.usuarioId }).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "notificacao", entidadeId: n.id, acao: "INCLUSAO", depois: { id: n.id, cid10: n.cid10, prazo: n.prazo } });
      return n;
    } catch (e) {
      if ((e as { code?: string }).code === "23505" || (e as { cause?: { code?: string } }).cause?.code === "23505") throw new Error("Agravo já notificado para este paciente nesta data");
      throw e;
    }
  });
}

/** Classifica (suspeito → confirmado/descartado). Confirmado/descartado encerra a notificação. */
export async function classificar(db: Db, ator: Ator, id: string, classificacao: (typeof CLASSIFICACOES)[number]) {
  exigir(ator.perfil, "vigilancia:notificar");
  const c = z.enum(CLASSIFICACOES).parse(classificacao);
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(notificacao).where(and(eq(notificacao.id, id), eq(notificacao.estabelecimentoId, ator.estabelecimentoId), isNull(notificacao.excluidoEm)));
    if (!a) throw new Error("Notificação não encontrada");
    if (a.encerradaEm) throw new Error("Notificação já encerrada");
    const [u] = await tx.update(notificacao).set({ classificacao: c, encerradaEm: c === "SUSPEITO" ? null : new Date(), atualizadoEm: new Date() }).where(eq(notificacao.id, id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "notificacao", entidadeId: id, acao: "ALTERACAO", antes: { classificacao: a.classificacao }, depois: { classificacao: c } });
    return u;
  });
}

/** Notificações dos últimos `dias` dias do estabelecimento; imediatas e em aberto primeiro. Leitura auditada. */
export async function listarNotificacoes(db: Db, ator: Ator, dias = 30) {
  exigir(ator.perfil, "vigilancia:ler");
  const desde = new Date(Date.now() - 3 * 3600000 - Math.min(Math.max(dias, 1), 365) * 86400000).toISOString().slice(0, 10);
  const itens = await db.select({ n: notificacao, paciente: cidadao.nome }).from(notificacao)
    .innerJoin(cidadao, eq(cidadao.id, notificacao.cidadaoId))
    .where(and(eq(notificacao.estabelecimentoId, ator.estabelecimentoId), isNull(notificacao.excluidoEm), gte(notificacao.dataNotificacao, desde)))
    .orderBy(desc(notificacao.dataNotificacao));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "notificacao", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  const abertas = (x: { n: typeof notificacao.$inferSelect }) => (x.n.encerradaEm ? 1 : 0);
  return itens.sort((a, b) => abertas(a) - abertas(b) || (a.n.prazo === "IMEDIATA" ? 0 : 1) - (b.n.prazo === "IMEDIATA" ? 0 : 1));
}

/** Ficha de notificação (dados que o sistema guarda, na ordem da ficha de notificação/investigação do SINAN) para impressão. Auditada. */
export async function notificacaoParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "vigilancia:ler");
  z.uuid().parse(id);
  const [x] = await db.select({ n: notificacao, paciente: cidadao.nome, nascimento: cidadao.nascimento, sexo: cidadao.sexo, nomeMae: cidadao.nomeMae, cns: cidadao.cns, cpf: cidadao.cpf, logradouro: cidadao.logradouro, numeroEnd: cidadao.numero, bairro: cidadao.bairro,
      unidade: estabelecimento.nome, cnes: estabelecimento.cnes, notificador: usuario.nome, cnsNotificador: usuario.cns, cbo: usuario.cbo })
    .from(notificacao).innerJoin(cidadao, eq(cidadao.id, notificacao.cidadaoId)).innerJoin(estabelecimento, eq(estabelecimento.id, notificacao.estabelecimentoId)).innerJoin(usuario, eq(usuario.id, notificacao.notificadorId))
    .where(and(eq(notificacao.id, id), eq(notificacao.estabelecimentoId, ator.estabelecimentoId), isNull(notificacao.excluidoEm)));
  if (!x) throw new Error("Notificação não encontrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "notificacao", entidadeId: id, acao: "LEITURA", depois: { impresso: "ficha_notificacao" } });
  return { ...x, cidNomes: await descricoesCid(db, [x.n.cid10]) };
}
