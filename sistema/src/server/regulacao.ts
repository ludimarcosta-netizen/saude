import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, encaminhamento, estabelecimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { AcessoNegado, exigir, pode } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

export const RISCOS = ["VERMELHO", "AMARELO", "VERDE", "AZUL"] as const; // protocolo de classificação de risco
const vazio = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const encaminhamentoSchema = z.object({
  cidadaoId: z.uuid(),
  especialidade: z.string().trim().min(3, "Informe a especialidade").max(80),
  procedimento: z.preprocess(vazio, z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos").optional()),
  cid10: z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido"),
  risco: z.enum(RISCOS),
  justificativa: z.string().trim().min(10, "Descreva a justificativa clínica (mín. 10 caracteres)").max(3000),
});

export async function solicitar(db: Db, ator: Ator, entrada: z.input<typeof encaminhamentoSchema>) {
  exigir(ator.perfil, "regulacao:solicitar");
  const d = encaminhamentoSchema.parse(entrada);
  if (d.procedimento && !(await buscarProcedimento(db, d.procedimento))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [x] = await tx.select({ id: encaminhamento.id }).from(encaminhamento).where(and(eq(encaminhamento.cidadaoId, d.cidadaoId), eq(encaminhamento.especialidade, d.especialidade), inArray(encaminhamento.status, ["PENDENTE", "AGENDADO"]), isNull(encaminhamento.excluidoEm)));
    if (x) throw new Error("Já existe encaminhamento em aberto para esta especialidade");
    const [e] = await tx.insert(encaminhamento).values({ ...d, origemId: ator.estabelecimentoId, solicitanteId: ator.usuarioId }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: e.id, acao: "INCLUSAO", depois: { id: e.id, especialidade: d.especialidade, risco: d.risco } });
    return e;
  });
}

export async function agendar(db: Db, ator: Ator, id: string, entrada: { destino: string; dataAgendada: string }) {
  exigir(ator.perfil, "regulacao:regular");
  const d = z.object({ destino: z.string().trim().min(3, "Informe o destino").max(120), dataAgendada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida") }).parse(entrada);
  const [e] = await db.update(encaminhamento).set({ ...d, status: "AGENDADO", atualizadoEm: new Date() })
    .where(and(eq(encaminhamento.id, id), eq(encaminhamento.status, "PENDENTE"), isNull(encaminhamento.excluidoEm))).returning();
  if (!e) throw new Error("Encaminhamento não encontrado ou não está pendente");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: id, acao: "ALTERACAO", antes: { status: "PENDENTE" }, depois: { status: "AGENDADO", destino: d.destino } });
  return e;
}

export async function concluir(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "regulacao:regular");
  const [e] = await db.update(encaminhamento).set({ status: "REALIZADO", atualizadoEm: new Date() })
    .where(and(eq(encaminhamento.id, id), eq(encaminhamento.status, "AGENDADO"), isNull(encaminhamento.excluidoEm))).returning();
  if (!e) throw new Error("Encaminhamento não encontrado ou não está agendado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: id, acao: "ALTERACAO", antes: { status: "AGENDADO" }, depois: { status: "REALIZADO" } });
  return e;
}

/** Cancelamento exige motivo; solicitante ou regulador. */
export async function cancelar(db: Db, ator: Ator, id: string, motivo: string) {
  if (!pode(ator.perfil, "regulacao:solicitar") && !pode(ator.perfil, "regulacao:regular")) {
    throw new AcessoNegado("regulacao:regular");
  }
  z.uuid().parse(id);
  const m = z.string().trim().min(5, "Informe o motivo do cancelamento").max(500).parse(motivo);
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(encaminhamento).where(and(eq(encaminhamento.id, id), inArray(encaminhamento.status, ["PENDENTE", "AGENDADO"]), isNull(encaminhamento.excluidoEm)));
    if (!a) throw new Error("Encaminhamento não encontrado ou já encerrado");
    if (a.solicitanteId === ator.usuarioId) exigir(ator.perfil, "regulacao:solicitar"); else exigir(ator.perfil, "regulacao:regular");
    const [e] = await tx.update(encaminhamento).set({ status: "CANCELADO", motivoCancelamento: m, atualizadoEm: new Date() }).where(eq(encaminhamento.id, id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: id, acao: "ALTERACAO", antes: { status: a.status }, depois: { status: "CANCELADO" } });
    return e;
  });
}

const ORDEM_RISCO = sql`case ${encaminhamento.risco} when 'VERMELHO' then 0 when 'AMARELO' then 1 when 'VERDE' then 2 else 3 end`;

/** Fila de regulação: pendentes por risco e depois por antiguidade, com posição. Leitura auditada. */
export async function filaDeRegulacao(db: Db, ator: Ator, especialidade?: string) {
  exigir(ator.perfil, "regulacao:ler");
  const cond = [eq(encaminhamento.status, "PENDENTE"), isNull(encaminhamento.excluidoEm)];
  if (especialidade) cond.push(eq(encaminhamento.especialidade, especialidade));
  const itens = await db.select({ e: encaminhamento, paciente: cidadao.nome }).from(encaminhamento).innerJoin(cidadao, eq(cidadao.id, encaminhamento.cidadaoId))
    .where(and(...cond)).orderBy(ORDEM_RISCO, asc(encaminhamento.criadoEm)).limit(200);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return itens.map((x, i) => ({ ...x, posicao: i + 1 }));
}

export async function acompanhar(db: Db, ator: Ator) {
  exigir(ator.perfil, "regulacao:ler");
  const itens = await db.select({ e: encaminhamento, paciente: cidadao.nome }).from(encaminhamento).innerJoin(cidadao, eq(cidadao.id, encaminhamento.cidadaoId))
    .where(and(eq(encaminhamento.status, "AGENDADO"), isNull(encaminhamento.excluidoEm))).orderBy(asc(encaminhamento.dataAgendada)).limit(200);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return itens;
}


/** Guia de encaminhamento para impressão (REFERRAL_REQUEST do SIGSS). Auditada. */
export async function encaminhamentoParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "regulacao:ler");
  z.uuid().parse(id);
  const [x] = await db.select({ e: encaminhamento, paciente: cidadao.nome, cpf: cidadao.cpf, cns: cidadao.cns, nascimento: cidadao.nascimento, profissional: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(encaminhamento).innerJoin(cidadao, eq(cidadao.id, encaminhamento.cidadaoId)).innerJoin(usuario, eq(usuario.id, encaminhamento.solicitanteId)).innerJoin(estabelecimento, eq(estabelecimento.id, encaminhamento.origemId))
    .where(and(eq(encaminhamento.id, id), eq(encaminhamento.origemId, ator.estabelecimentoId), isNull(encaminhamento.excluidoEm)));
  if (!x) throw new Error("Encaminhamento não encontrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: id, acao: "LEITURA" });
  return x;
}

/** Encaminhamentos de regulação do cidadão, do mais recente para o mais antigo. Leitura auditada. */
export async function encaminhamentosDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  if (!pode(ator.perfil, "regulacao:ler") && !pode(ator.perfil, "prontuario:ler")) exigir(ator.perfil, "regulacao:ler");
  z.uuid().parse(cidadaoId);
  const itens = await db.select({
    e: encaminhamento,
    solicitante: usuario.nome,
    unidade: estabelecimento.nome,
  })
    .from(encaminhamento)
    .innerJoin(usuario, eq(usuario.id, encaminhamento.solicitanteId))
    .innerJoin(estabelecimento, eq(estabelecimento.id, encaminhamento.origemId))
    .where(and(eq(encaminhamento.cidadaoId, cidadaoId), isNull(encaminhamento.excluidoEm)))
    .orderBy(desc(encaminhamento.criadoEm))
    .limit(100);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "encaminhamento", entidadeId: cidadaoId, acao: "LEITURA" });
  return itens;
}
