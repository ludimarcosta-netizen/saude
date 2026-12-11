import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendamento, atendimento, atendimentoDiagnostico, auditLog, cidadao, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

// Campo opcional vazio do formulário chega como "" ou [""]: vira ausente, nunca 0.
const codigos = (max: number) => z.preprocess((v) => { const l = (Array.isArray(v) ? v : [v]).filter((x) => x !== undefined && x !== null && x !== ""); return l.length ? l : undefined; }, z.array(z.coerce.number().int().min(1).max(max)).max(10).optional());
const texto = z.string().trim().max(10000).default("");
export const soapSchema = z.object({
  subjetivo: texto, objetivo: texto, avaliacao: texto, plano: texto,
  // CIDs adicionais separados por vírgula/espaço; viram diagnósticos do atendimento (além do principal).
  cidsAdicionais: z.preprocess((v) => (typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : v), z.array(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 adicional inválido")).max(10).optional()),
  encaminhamentosOdonto: codigos(10), vigilanciaBucal: codigos(6),
  procedimento: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos").optional()),
  cid10: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido").optional()),
});

async function cidadaoAtivo(db: Db, id: string) {
  const [c] = await db.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  return c;
}

type Tx = Pick<Db, "insert" | "delete">;
const semPonto = (c: string) => c.replace(".", "").toUpperCase();
/** Principal + adicionais, sem repetir. Substitui os diagnósticos existentes do atendimento. */
async function gravarDiagnosticos(tx: Tx, atendimentoId: string, principal: string | undefined, adicionais: string[] | undefined) {
  const cids = [...new Set([principal, ...(adicionais ?? [])].filter((c): c is string => !!c).map(semPonto))];
  await tx.delete(atendimentoDiagnostico).where(eq(atendimentoDiagnostico.atendimentoId, atendimentoId));
  if (cids.length) await tx.insert(atendimentoDiagnostico).values(cids.map((cid10) => ({ atendimentoId, cid10 })));
}

export async function iniciarAtendimento(db: Db, ator: Ator, entrada: { cidadaoId: string; agendamentoId?: string } & z.input<typeof soapSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const { cidadaoId, agendamentoId } = z.object({ cidadaoId: z.uuid(), agendamentoId: z.uuid().optional() }).parse(entrada);
  const d = soapSchema.parse(entrada);
  await cidadaoAtivo(db, cidadaoId);
  if (d.procedimento && !(await buscarProcedimento(db, d.procedimento))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const { cidsAdicionais, ...dados } = d;
    const [a] = await tx.insert(atendimento).values({ ...dados, cidadaoId, agendamentoId, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId }).returning();
    await gravarDiagnosticos(tx, a.id, d.cid10, cidsAdicionais);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atendimento", entidadeId: a.id, acao: "INCLUSAO", depois: { id: a.id, cidadaoId } });
    return a;
  });
}

export async function salvarRascunho(db: Db, ator: Ator, id: string, entrada: z.input<typeof soapSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = soapSchema.parse(entrada);
  if (d.procedimento && !(await buscarProcedimento(db, d.procedimento))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  const { cidsAdicionais, ...dados } = d;
  return db.transaction(async (tx) => {
    const [a] = await tx.update(atendimento).set({ ...dados, atualizadoEm: new Date() })
      .where(and(eq(atendimento.id, id), eq(atendimento.profissionalId, ator.usuarioId), eq(atendimento.status, "RASCUNHO"), isNull(atendimento.excluidoEm))).returning();
    if (!a) throw new Error("Atendimento não encontrado, de outro profissional ou já finalizado");
    await gravarDiagnosticos(tx, id, d.cid10, cidsAdicionais);
    return a;
  });
}

/** Finaliza: exige avaliação e plano; torna imutável; marca o agendamento como CONSULTADO. */
export async function finalizarAtendimento(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:escrever");
  return db.transaction(async (tx) => {
    const [a] = await tx.select().from(atendimento).where(and(eq(atendimento.id, id), eq(atendimento.profissionalId, ator.usuarioId), eq(atendimento.status, "RASCUNHO")));
    if (!a) throw new Error("Atendimento não encontrado, de outro profissional ou já finalizado");
    if (!a.avaliacao.trim() || !a.plano.trim()) throw new Error("Avaliação e plano são obrigatórios para finalizar");
    const [f] = await tx.update(atendimento).set({ status: "FINALIZADO", finalizadoEm: new Date() }).where(eq(atendimento.id, id)).returning();
    if (a.agendamentoId) await tx.update(agendamento).set({ status: "CONSULTADO", atualizadoEm: new Date() }).where(and(eq(agendamento.id, a.agendamentoId), eq(agendamento.status, "AGENDADO")));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atendimento", entidadeId: id, acao: "ALTERACAO", antes: { status: "RASCUNHO" }, depois: { status: "FINALIZADO" } });
    return f;
  });
}

/** Leitura do histórico clínico: cada acesso é auditado (LGPD). */
export async function historico(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  await cidadaoAtivo(db, cidadaoId);
  const itens = await db.select({ a: atendimento, profissional: usuario.nome }).from(atendimento)
    .innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.cidadaoId, cidadaoId), isNull(atendimento.excluidoEm))).orderBy(desc(atendimento.criadoEm)).limit(100);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atendimento", entidadeId: cidadaoId, acao: "LEITURA" });
  // rascunhos só aparecem para o autor
  return itens.filter((x) => x.a.status === "FINALIZADO" || x.a.profissionalId === ator.usuarioId);
}
