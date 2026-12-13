import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { administracaoDose, auditLog, cidadao, evolucao, internacao, prescricaoItem, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { emitirReceita } from "./receita";
import { exigir } from "./rbac";

async function internacaoAtiva(db: Db, ator: Ator, id: string) {
  const [i] = await db.select().from(internacao).where(and(eq(internacao.id, id), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO")));
  if (!i) throw new Error("Internação ativa não encontrada");
  return i;
}

export const evolucaoSchema = z.object({ texto: z.string().trim().min(10, "Evolução muito curta (mín. 10 caracteres)").max(5000) });

/** Evolução do dia: o tipo vem do perfil do autor (médico → MEDICA, enfermeiro → ENFERMAGEM). Imutável depois de gravada. */
export async function registrarEvolucao(db: Db, ator: Ator, internacaoId: string, entrada: z.input<typeof evolucaoSchema>) {
  exigir(ator.perfil, "evolucao:escrever");
  const { texto } = evolucaoSchema.parse(entrada);
  await internacaoAtiva(db, ator, internacaoId);
  const tipo = ator.perfil === "ENFERMEIRO" ? "ENFERMAGEM" : "MEDICA";
  const [e] = await db.insert(evolucao).values({ internacaoId, autorId: ator.usuarioId, tipo, texto }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "evolucao", entidadeId: e.id, acao: "INCLUSAO", depois: { id: e.id, internacaoId, tipo } });
  return e;
}

export const TIPOS_PRESCRICAO = { MEDICAMENTO: "Medicamento", CUIDADO: "Cuidado / observação", ALTA: "Prescrição de alta" } as const;
export type TipoPrescricao = keyof typeof TIPOS_PRESCRICAO;
const campoOpc = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(60).optional());
export const prescricaoSchema = z.object({
  tipo: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(["MEDICAMENTO", "CUIDADO", "ALTA"]).default("MEDICAMENTO")),
  descricao: z.string().trim().min(3, "Informe o medicamento/cuidado").max(300),
  dose: campoOpc, via: campoOpc,
  frequencia: z.string().trim().min(1, "Informe a frequência").max(40),
}).superRefine((v, ctx) => {
  // medicamento e prescrição de alta têm dose e via; cuidado/observação (ex.: "aferir PA em 60 minutos") não
  if (v.tipo !== "CUIDADO") {
    if (!v.dose) ctx.addIssue({ code: "custom", path: ["dose"], message: "Informe a dose" });
    if (!v.via) ctx.addIssue({ code: "custom", path: ["via"], message: "Informe a via" });
  }
});

export async function prescrever(db: Db, ator: Ator, internacaoId: string, entrada: z.input<typeof prescricaoSchema>) {
  exigir(ator.perfil, "prescricao:escrever");
  const d = prescricaoSchema.parse(entrada);
  await internacaoAtiva(db, ator, internacaoId);
  const [p] = await db.insert(prescricaoItem).values({ ...d, dose: d.dose ?? "—", via: d.via ?? "—", internacaoId, prescritorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "prescricao_item", entidadeId: p.id, acao: "INCLUSAO", depois: { id: p.id, internacaoId, descricao: d.descricao } });
  return p;
}

/** Item prescrito não se edita nem se apaga: suspende-se com motivo, mantendo o histórico. */
export async function suspender(db: Db, ator: Ator, itemId: string, motivo: string) {
  exigir(ator.perfil, "prescricao:escrever");
  const m = z.string().trim().min(5, "Informe o motivo da suspensão").max(300).parse(motivo);
  return db.transaction(async (tx) => {
    const [a] = await tx.select({ p: prescricaoItem, estab: internacao.estabelecimentoId }).from(prescricaoItem).innerJoin(internacao, eq(internacao.id, prescricaoItem.internacaoId)).where(and(eq(prescricaoItem.id, itemId), eq(prescricaoItem.status, "ATIVA")));
    if (!a || a.estab !== ator.estabelecimentoId) throw new Error("Item ativo não encontrado");
    const [p] = await tx.update(prescricaoItem).set({ status: "SUSPENSA", suspensaPorId: ator.usuarioId, motivoSuspensao: m, atualizadoEm: new Date() }).where(eq(prescricaoItem.id, itemId)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "prescricao_item", entidadeId: itemId, acao: "ALTERACAO", antes: { status: "ATIVA" }, depois: { status: "SUSPENSA" } });
    return p;
  });
}

/** Prontuário da internação: dados do paciente, prescrição e evoluções. Leitura auditada. */
export async function prontuarioDaInternacao(db: Db, ator: Ator, internacaoId: string) {
  exigir(ator.perfil, "internacao:ler");
  const [i] = await db.select({ i: internacao, paciente: cidadao.nome }).from(internacao).innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
    .where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId)));
  if (!i) throw new Error("Internação não encontrada");
  const itens = await db.select().from(prescricaoItem).where(and(eq(prescricaoItem.internacaoId, internacaoId), isNull(prescricaoItem.excluidoEm))).orderBy(asc(prescricaoItem.status), desc(prescricaoItem.criadoEm));
  const evol = await db.select({ e: evolucao, autor: usuario.nome }).from(evolucao).innerJoin(usuario, eq(usuario.id, evolucao.autorId)).where(eq(evolucao.internacaoId, internacaoId)).orderBy(desc(evolucao.criadoEm));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "LEITURA" });
  return { internacao: i.i, paciente: i.paciente, prescricao: itens, evolucoes: evol };
}

/** Registra a administração de uma dose de item ATIVO de internação ATIVA. Cada registro é imutável. */
export async function administrarDose(db: Db, ator: Ator, itemId: string, observacao = "") {
  exigir(ator.perfil, "dose:administrar");
  const obs = z.string().trim().max(300).parse(observacao);
  return db.transaction(async (tx) => {
    const [a] = await tx.select({ p: prescricaoItem, i: internacao }).from(prescricaoItem).innerJoin(internacao, eq(internacao.id, prescricaoItem.internacaoId))
      .where(and(eq(prescricaoItem.id, itemId), eq(internacao.estabelecimentoId, ator.estabelecimentoId)));
    if (!a) throw new Error("Item não encontrado");
    if (a.p.status !== "ATIVA") throw new Error("Item suspenso: não pode ser administrado");
    if (a.p.tipo === "ALTA") throw new Error("Prescrição de alta é para casa: não se administra no hospital");
    if (a.i.status !== "INTERNADO") throw new Error("Internação encerrada");
    const [d] = await tx.insert(administracaoDose).values({ prescricaoItemId: itemId, internacaoId: a.i.id, administradoPorId: ator.usuarioId, observacao: obs }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "administracao_dose", entidadeId: d.id, acao: "INCLUSAO", depois: { id: d.id, prescricaoItemId: itemId } });
    return d;
  });
}

/** Última administração e total de doses por item da internação. */
export async function resumoDeDoses(db: Db, ator: Ator, internacaoId: string) {
  exigir(ator.perfil, "internacao:ler");
  const rows = await db.select({ itemId: administracaoDose.prescricaoItemId, total: sql<number>`count(*)::int`, ultima: sql<Date>`max(${administracaoDose.administradoEm})` })
    .from(administracaoDose).innerJoin(internacao, eq(internacao.id, administracaoDose.internacaoId))
    .where(and(eq(administracaoDose.internacaoId, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId))).groupBy(administracaoDose.prescricaoItemId);
  return new Map(rows.map((r) => [r.itemId, { total: r.total, ultima: new Date(r.ultima) }]));
}

/**
 * Receita de alta: os itens de prescrição de alta ainda ativos viram uma receita do paciente (para imprimir e entregar), no nome de quem emite.
 * Vale também depois da alta registrada; cuidado e medicamento do hospital não entram. A receita segue as regras da receita comum (tipo, controlado, estoque).
 */
export async function receitaDeAlta(db: Db, ator: Ator, internacaoId: string) {
  exigir(ator.perfil, "prescricao:escrever");
  const id = z.uuid().parse(internacaoId);
  const [i] = await db.select({ cidadaoId: internacao.cidadaoId }).from(internacao).where(and(eq(internacao.id, id), eq(internacao.estabelecimentoId, ator.estabelecimentoId)));
  if (!i) throw new Error("Internação não encontrada");
  const itens = await db.select().from(prescricaoItem).where(and(eq(prescricaoItem.internacaoId, id), eq(prescricaoItem.tipo, "ALTA"), eq(prescricaoItem.status, "ATIVA"), isNull(prescricaoItem.excluidoEm))).orderBy(asc(prescricaoItem.criadoEm));
  if (!itens.length) throw new Error("Não há item de prescrição de alta ativo");
  const sem = (v: string) => (v === "—" ? undefined : v);
  const r = await emitirReceita(db, ator, {
    cidadaoId: i.cidadaoId,
    itens: itens.map((x) => ({ medicamento: x.descricao, posologia: [sem(x.dose), sem(x.via), x.frequencia].filter(Boolean).join(", ") || x.frequencia, viaAdministracao: sem(x.via), frequenciaDuracao: x.frequencia, quantidade: 1, produtoId: x.produtoId ?? undefined })),
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "receita", entidadeId: r.id, acao: "INCLUSAO", depois: { origem: "PRESCRICAO_DE_ALTA", internacaoId: id, itens: itens.length } });
  return r;
}
