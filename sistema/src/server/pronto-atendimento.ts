import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, medicacaoAtendimento, medicacaoDose, registroEnfermagem, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { competenciaDe, dataBrasilia, registrarProducao } from "./producao";
import { exigir } from "./rbac";

async function cidadaoAtivo(db: Db, id: string) {
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
}

const registroSchema = z.object({ cidadaoId: z.uuid(), atendimentoId: z.uuid().optional(), texto: z.string().trim().min(3, "Descreva o registro").max(5000) });
export async function registrarEnfermagem(db: Db, ator: Ator, entrada: z.input<typeof registroSchema>) {
  exigir(ator.perfil, "evolucao:escrever");
  const d = registroSchema.parse(entrada);
  await cidadaoAtivo(db, d.cidadaoId);
  return db.transaction(async (tx) => {
    const [r] = await tx.insert(registroEnfermagem).values({ ...d, autorId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, registradoEm: new Date() }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "registro_enfermagem", entidadeId: r.id, acao: "INCLUSAO", depois: { id: r.id, cidadaoId: d.cidadaoId } });
    return r;
  });
}

const medicacaoSchema = z.object({
  cidadaoId: z.uuid(), atendimentoId: z.uuid().optional(),
  medicamento: z.string().trim().min(2, "Informe o medicamento").max(200),
  posologia: z.string().trim().min(2, "Informe a posologia").max(500),
  via: z.string().trim().max(50).optional(),
});
export async function prescreverMedicacao(db: Db, ator: Ator, entrada: z.input<typeof medicacaoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = medicacaoSchema.parse(entrada);
  await cidadaoAtivo(db, d.cidadaoId);
  return db.transaction(async (tx) => {
    const [m] = await tx.insert(medicacaoAtendimento).values({ ...d, via: d.via || null, prescritorId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, prescritaEm: new Date() }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "medicacao_atendimento", entidadeId: m.id, acao: "INCLUSAO", depois: { id: m.id, cidadaoId: d.cidadaoId } });
    return m;
  });
}

/** Registra a administração de uma dose; só em medicação ATIVA e na unidade do operador. */
export async function administrarDose(db: Db, ator: Ator, medicacaoId: string) {
  exigir(ator.perfil, "evolucao:escrever");
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(medicacaoAtendimento).where(and(eq(medicacaoAtendimento.id, medicacaoId), eq(medicacaoAtendimento.estabelecimentoId, ator.estabelecimentoId)));
    if (!m) throw new Error("Medicação não encontrada");
    if (m.status !== "ATIVA") throw new Error("Medicação suspensa");
    const agora = new Date();
    const [d] = await tx.insert(medicacaoDose).values({ medicacaoId, administradaEm: agora, administradaPorId: ator.usuarioId }).returning();
    // Cada dose administrada é produção (0301100012, administração de medicamentos na atenção especializada) de quem aplicou.
    const [prof] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, ator.usuarioId));
    await registrarProducao(tx as unknown as Db, [{
      chave: `DOSE:${d.id}`, estabelecimentoId: m.estabelecimentoId, cidadaoId: m.cidadaoId, profissionalId: ator.usuarioId, cnsProfissional: prof?.cns ?? null, cbo: prof?.cbo ?? null,
      data: dataBrasilia(agora), procedimento: "0301100012", origem: "PROCEDIMENTO", competenciaApresentacao: competenciaDe(agora),
    }]);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "medicacao_dose", entidadeId: d.id, acao: "INCLUSAO", depois: { medicacaoId } });
    return d;
  });
}

export async function suspenderMedicacao(db: Db, ator: Ator, medicacaoId: string) {
  exigir(ator.perfil, "prontuario:escrever");
  const [m] = await db.update(medicacaoAtendimento).set({ status: "SUSPENSA", atualizadoEm: new Date() })
    .where(and(eq(medicacaoAtendimento.id, medicacaoId), eq(medicacaoAtendimento.estabelecimentoId, ator.estabelecimentoId), eq(medicacaoAtendimento.status, "ATIVA"))).returning();
  if (!m) throw new Error("Medicação não encontrada ou já suspensa");
  return m;
}

export async function prontoAtendimentoDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const registros = await db.select().from(registroEnfermagem).where(and(eq(registroEnfermagem.cidadaoId, cidadaoId), isNull(registroEnfermagem.excluidoEm))).orderBy(desc(registroEnfermagem.registradoEm)).limit(10);
  const meds = await db.select().from(medicacaoAtendimento).where(and(eq(medicacaoAtendimento.cidadaoId, cidadaoId), isNull(medicacaoAtendimento.excluidoEm))).orderBy(desc(medicacaoAtendimento.prescritaEm)).limit(10);
  const doses = meds.length ? await db.select().from(medicacaoDose).where(inArray(medicacaoDose.medicacaoId, meds.map((m) => m.id))).orderBy(desc(medicacaoDose.administradaEm)) : [];
  return { registros, medicacoes: meds.map((m) => ({ m, doses: doses.filter((d) => d.medicacaoId === m.id) })) };
}
