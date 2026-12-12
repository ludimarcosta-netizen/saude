import { and, asc, eq, gt, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, cirurgia, internacao, salaCirurgica } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

export const ANESTESIAS = ["GERAL", "RAQUI", "PERIDURAL", "LOCAL", "SEDACAO"] as const;
const ATIVAS = ["AGENDADA", "EM_ANDAMENTO"];

export const salaSchema = z.object({ codigo: z.string().trim().min(1).max(20).toUpperCase(), nome: z.string().trim().min(2).max(60) });
export const cirurgiaSchema = z.object({
  cidadaoId: z.uuid(),
  salaId: z.uuid(),
  internacaoId: z.preprocess((v) => (v === "" ? undefined : v), z.uuid().optional()),
  procedimento: z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos"),
  cid10: z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido"),
  anestesia: z.enum(ANESTESIAS),
  inicioPrevisto: z.coerce.date(),
  duracaoMin: z.coerce.number().int().min(15, "Duração mínima de 15 minutos").max(1440),
});

export async function criarSala(db: Db, ator: Ator, entrada: z.input<typeof salaSchema>) {
  exigir(ator.perfil, "cirurgia:agendar");
  const d = salaSchema.parse(entrada);
  const [r] = await db.insert(salaCirurgica).values({ ...d, estabelecimentoId: ator.estabelecimentoId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "sala_cirurgica", entidadeId: r.id, acao: "INCLUSAO", depois: d });
  return r;
}

/** Agenda sem sobreposição na mesma sala (a sala é travada na transação para duas marcações simultâneas não passarem). */
export async function agendarCirurgia(db: Db, ator: Ator, entrada: z.input<typeof cirurgiaSchema>) {
  exigir(ator.perfil, "cirurgia:agendar");
  const d = cirurgiaSchema.parse(entrada);
  if (d.inicioPrevisto.getTime() < Date.now() - 5 * 60000) throw new Error("Horário no passado");
  if (!(await buscarProcedimento(db, d.procedimento))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const [sala] = await tx.select().from(salaCirurgica).where(and(eq(salaCirurgica.id, d.salaId), eq(salaCirurgica.estabelecimentoId, ator.estabelecimentoId), eq(salaCirurgica.ativa, true), isNull(salaCirurgica.excluidoEm))).for("update");
    if (!sala) throw new Error("Sala inexistente ou inativa neste estabelecimento");
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const fim = new Date(d.inicioPrevisto.getTime() + d.duracaoMin * 60000);
    const [x] = await tx.select({ id: cirurgia.id }).from(cirurgia).where(and(
      eq(cirurgia.salaId, d.salaId), inArray(cirurgia.status, ATIVAS), isNull(cirurgia.excluidoEm),
      lt(cirurgia.inicioPrevisto, fim), gt(sql`${cirurgia.inicioPrevisto} + make_interval(mins => ${cirurgia.duracaoMin})`, d.inicioPrevisto)));
    if (x) throw new Error("Sala ocupada neste horário");
    if (d.internacaoId) {
      const [i] = await tx.select({ id: internacao.id }).from(internacao).where(and(eq(internacao.id, d.internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.cidadaoId, d.cidadaoId)));
      if (!i) throw new Error("Internação não pertence a este paciente nesta unidade");
    }
    const [r] = await tx.insert(cirurgia).values({ ...d, estabelecimentoId: ator.estabelecimentoId, cirurgiaoId: ator.usuarioId }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cirurgia", entidadeId: r.id, acao: "INCLUSAO", depois: { id: r.id, salaId: d.salaId, procedimento: d.procedimento } });
    return r;
  });
}

const ETAPAS = { entrada: "checklistEntrada", pausa: "checklistPausa", saida: "checklistSaida" } as const;
export type EtapaChecklist = keyof typeof ETAPAS;

/** Lista de verificação de segurança cirúrgica (OMS): sign in, time out, sign out. */
export async function confirmarChecklist(db: Db, ator: Ator, id: string, etapa: EtapaChecklist) {
  exigir(ator.perfil, "cirurgia:operar");
  const col = ETAPAS[etapa];
  if (!col) throw new Error("Etapa inválida");
  const [r] = await db.update(cirurgia).set({ [col]: true, atualizadoEm: new Date() })
    .where(and(eq(cirurgia.id, id), eq(cirurgia.estabelecimentoId, ator.estabelecimentoId), inArray(cirurgia.status, ATIVAS), isNull(cirurgia.excluidoEm))).returning();
  if (!r) throw new Error("Cirurgia não encontrada ou encerrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cirurgia", entidadeId: id, acao: "ALTERACAO", depois: { checklist: etapa } });
  return r;
}

export async function iniciarCirurgia(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "cirurgia:operar");
  const [r] = await db.update(cirurgia).set({ status: "EM_ANDAMENTO", iniciadaEm: new Date(), atualizadoEm: new Date() })
    .where(and(eq(cirurgia.id, id), eq(cirurgia.estabelecimentoId, ator.estabelecimentoId), eq(cirurgia.status, "AGENDADA"), eq(cirurgia.checklistEntrada, true), eq(cirurgia.checklistPausa, true), isNull(cirurgia.excluidoEm))).returning();
  if (!r) throw new Error("Não é possível iniciar: cirurgia não agendada ou checklist de entrada e pausa cirúrgica incompleto");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cirurgia", entidadeId: id, acao: "ALTERACAO", antes: { status: "AGENDADA" }, depois: { status: "EM_ANDAMENTO" } });
  return r;
}

export async function concluirCirurgia(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "cirurgia:operar");
  const [r] = await db.update(cirurgia).set({ status: "CONCLUIDA", concluidaEm: new Date(), atualizadoEm: new Date() })
    .where(and(eq(cirurgia.id, id), eq(cirurgia.estabelecimentoId, ator.estabelecimentoId), eq(cirurgia.status, "EM_ANDAMENTO"), eq(cirurgia.checklistSaida, true), isNull(cirurgia.excluidoEm))).returning();
  if (!r) throw new Error("Não é possível concluir: cirurgia não está em andamento ou falta o checklist de saída");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cirurgia", entidadeId: id, acao: "ALTERACAO", antes: { status: "EM_ANDAMENTO" }, depois: { status: "CONCLUIDA" } });
  return r;
}

export async function cancelarCirurgia(db: Db, ator: Ator, id: string, motivo: string) {
  exigir(ator.perfil, "cirurgia:agendar");
  const m = z.string().trim().min(5, "Informe o motivo do cancelamento").max(500).parse(motivo);
  const [r] = await db.update(cirurgia).set({ status: "CANCELADA", motivoCancelamento: m, atualizadoEm: new Date() })
    .where(and(eq(cirurgia.id, id), eq(cirurgia.estabelecimentoId, ator.estabelecimentoId), eq(cirurgia.status, "AGENDADA"), isNull(cirurgia.excluidoEm))).returning();
  if (!r) throw new Error("Só é possível cancelar cirurgia agendada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cirurgia", entidadeId: id, acao: "ALTERACAO", antes: { status: "AGENDADA" }, depois: { status: "CANCELADA", motivo: m } });
  return r;
}

export async function mapaCirurgico(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "cirurgia:ler");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data inválida");
  const ini = new Date(`${dia}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
  const rows = await db.select({ c: cirurgia, sala: salaCirurgica.codigo, paciente: cidadao.nome }).from(cirurgia)
    .innerJoin(salaCirurgica, eq(salaCirurgica.id, cirurgia.salaId)).innerJoin(cidadao, eq(cidadao.id, cirurgia.cidadaoId))
    .where(and(eq(cirurgia.estabelecimentoId, ator.estabelecimentoId), gte(cirurgia.inicioPrevisto, ini), lt(cirurgia.inicioPrevisto, fim), isNull(cirurgia.excluidoEm)))
    .orderBy(asc(salaCirurgica.codigo), asc(cirurgia.inicioPrevisto));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cirurgia", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return rows;
}
