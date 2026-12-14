import { and, desc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, medicacaoAtendimento, medicacaoDose, registroEnfermagem, usuario } from "@/db/schema";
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
  exigir(ator.perfil, "prescricao:escrever");
  const d = medicacaoSchema.parse(entrada);
  await cidadaoAtivo(db, d.cidadaoId);
  return db.transaction(async (tx) => {
    const [m] = await tx.insert(medicacaoAtendimento).values({ ...d, via: d.via || null, prescritorId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, prescritaEm: new Date() }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "medicacao_atendimento", entidadeId: m.id, acao: "INCLUSAO", depois: { id: m.id, cidadaoId: d.cidadaoId } });
    return m;
  });
}

/** Registra a administração de uma dose; só em medicação ATIVA e na unidade do operador. */
export async function administrarDose(db: Db, ator: Ator, medicacaoId: string) {
  exigir(ator.perfil, "dose:administrar");
  z.uuid().parse(medicacaoId);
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
  exigir(ator.perfil, "prescricao:escrever");
  z.uuid().parse(medicacaoId);
  return db.transaction(async (tx) => {
    const [m] = await tx.update(medicacaoAtendimento).set({ status: "SUSPENSA", atualizadoEm: new Date() })
      .where(and(eq(medicacaoAtendimento.id, medicacaoId), eq(medicacaoAtendimento.estabelecimentoId, ator.estabelecimentoId), eq(medicacaoAtendimento.status, "ATIVA"), isNull(medicacaoAtendimento.excluidoEm))).returning();
    if (!m) throw new Error("Medicação não encontrada ou já suspensa");
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "medicacao_atendimento", entidadeId: m.id, acao: "ALTERACAO", antes: { status: "ATIVA" }, depois: { status: "SUSPENSA" } });
    return m;
  });
}

export async function prontoAtendimentoDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const registros = await db.select().from(registroEnfermagem).where(and(eq(registroEnfermagem.cidadaoId, cidadaoId), isNull(registroEnfermagem.excluidoEm))).orderBy(desc(registroEnfermagem.registradoEm)).limit(10);
  const meds = await db.select().from(medicacaoAtendimento).where(and(eq(medicacaoAtendimento.cidadaoId, cidadaoId), isNull(medicacaoAtendimento.excluidoEm))).orderBy(desc(medicacaoAtendimento.prescritaEm)).limit(10);
  const doses = meds.length ? await db.select().from(medicacaoDose).where(inArray(medicacaoDose.medicacaoId, meds.map((m) => m.id))).orderBy(desc(medicacaoDose.administradaEm)) : [];
  return { registros, medicacoes: meds.map((m) => ({ m, doses: doses.filter((d) => d.medicacaoId === m.id) })) };
}

/** Evolução de enfermagem para impressão (o relatório mais gerado no SIGSS): registros do período em ordem cronológica. Auditada. */
export async function evolucaoEnfermagemParaImpressao(db: Db, ator: Ator, cidadaoId: string, periodo: { de?: string; ate?: string } = {}) {
  exigir(ator.perfil, "prontuario:ler");
  const de = periodo.de ? new Date(`${periodo.de}T00:00:00-03:00`) : null;
  const ate = periodo.ate ? new Date(new Date(`${periodo.ate}T00:00:00-03:00`).getTime() + 86400000) : null;
  const cond = [eq(registroEnfermagem.cidadaoId, cidadaoId), eq(registroEnfermagem.estabelecimentoId, ator.estabelecimentoId), isNull(registroEnfermagem.excluidoEm)];
  if (de) cond.push(gte(registroEnfermagem.registradoEm, de));
  if (ate) cond.push(lt(registroEnfermagem.registradoEm, ate));
  const registros = await db.select({ r: registroEnfermagem, autor: usuario.nome, cbo: usuario.cbo }).from(registroEnfermagem).innerJoin(usuario, eq(usuario.id, registroEnfermagem.autorId)).where(and(...cond)).orderBy(registroEnfermagem.registradoEm);
  if (!registros.length) throw new Error("Nenhum registro de enfermagem no período");
  const [c] = await db.select({ nome: cidadao.nome, cns: cidadao.cns, cpf: cidadao.cpf, nascimento: cidadao.nascimento }).from(cidadao).where(eq(cidadao.id, cidadaoId));
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "registro_enfermagem", entidadeId: cidadaoId, acao: "LEITURA" });
  return { paciente: c, unidade: u, registros };
}
