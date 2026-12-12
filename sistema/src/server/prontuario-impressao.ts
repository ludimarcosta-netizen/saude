import { and, asc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, estabelecimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const VALIDADE_MS = 15 * 60000;

/** Passo 1 (SIGSS: Relatório de Prontuário): a impressão exige justificativa e fica no histórico de impressões (auditoria). Devolve o protocolo da impressão. */
export async function solicitarImpressaoProntuario(db: Db, ator: Ator, cidadaoId: string, justificativa: string) {
  exigir(ator.perfil, "prontuario:ler");
  const d = z.object({ id: z.uuid(), j: z.string().trim().min(5, "Informe a justificativa da impressão").max(500) }).parse({ id: cidadaoId, j: justificativa });
  const [c] = await db.select({ id: cidadao.id }).from(cidadao).where(and(eq(cidadao.id, d.id), isNull(cidadao.excluidoEm)));
  if (!c) throw new Error("Paciente não encontrado");
  const [x] = await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "prontuario_impressao", entidadeId: d.id, acao: "LEITURA", depois: { justificativa: d.j, estabelecimentoId: ator.estabelecimentoId } }).returning({ id: auditLog.id });
  return x.id;
}

/** Passo 2: o conteúdo só sai com um protocolo de impressão do próprio usuário, deste paciente e recente. Traz os atendimentos finalizados em ordem cronológica. */
export async function prontuarioParaImpressao(db: Db, ator: Ator, cidadaoId: string, protocolo: string) {
  exigir(ator.perfil, "prontuario:ler");
  const d = z.object({ id: z.uuid(), p: z.uuid() }).parse({ id: cidadaoId, p: protocolo });
  const [h] = await db.select().from(auditLog).where(and(eq(auditLog.id, d.p), eq(auditLog.entidade, "prontuario_impressao"), eq(auditLog.entidadeId, d.id), eq(auditLog.usuarioId, ator.usuarioId)));
  if (!h || Date.now() - h.em.getTime() > VALIDADE_MS) throw new Error("Impressão não autorizada ou expirada: informe a justificativa novamente");
  const [c] = await db.select({ nome: cidadao.nome, cns: cidadao.cns, nascimento: cidadao.nascimento }).from(cidadao).where(eq(cidadao.id, d.id));
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const itens = await db.select({ a: atendimento, profissional: usuario.nome, cbo: usuario.cbo }).from(atendimento).innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.cidadaoId, d.id), eq(atendimento.status, "FINALIZADO"), isNull(atendimento.excluidoEm))).orderBy(asc(atendimento.criadoEm));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atendimento", entidadeId: d.id, acao: "LEITURA", depois: { impressao: d.p } });
  return { paciente: c, unidade: u, itens, justificativa: (h.depois as { justificativa: string }).justificativa };
}
