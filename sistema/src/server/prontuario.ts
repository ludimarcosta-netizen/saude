import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendaHorario, agendamento, atendimento, atendimentoDiagnostico, auditLog, cidadao, ciap2, estabelecimento, triagem, usuario } from "@/db/schema";
import { inicioDoDiaNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { competenciaDe, dataBrasilia, registrarProducao } from "./producao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

// Campo opcional vazio do formulário chega como "" ou [""]: vira ausente, nunca 0.
const codigos = (max: number) => z.preprocess((v) => { const l = (Array.isArray(v) ? v : [v]).filter((x) => x !== undefined && x !== null && x !== ""); return l.length ? l : undefined; }, z.array(z.coerce.number().int().min(1).max(max)).max(10).optional());
const texto = z.string().trim().max(10000).default("");
export const soapSchema = z.object({
  subjetivo: texto, objetivo: texto, avaliacao: texto, plano: texto,
  // CIDs adicionais separados por vírgula/espaço; viram diagnósticos do atendimento (além do principal).
  cidsAdicionais: z.preprocess((v) => (typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : v), z.array(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 adicional inválido")).max(10).optional()),
  // CIAP-2 (letra e 2 dígitos, ex.: A04), separados por vírgula/espaço; conferidos no catálogo quando ele está carregado
  ciaps: z.preprocess((v) => (typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : v), z.array(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}$/, "CIAP-2 inválido (ex.: A04)")).max(5).optional()),
  encaminhamentosOdonto: codigos(10), vigilanciaBucal: codigos(6),
  procedimento: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos").optional()),
  // Outros procedimentos feitos no mesmo atendimento (separados por vírgula/espaço); cada um vira uma linha de produção.
  gestante: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false),
  necessidadesEspeciais: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false),
  condutaEsus: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number().int().min(1).max(5).optional()),
  procedimentosAdicionais: z.preprocess((v) => (typeof v === "string" ? v.split(/[\s,;]+/).filter(Boolean) : v), z.array(z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP adicional deve ter 10 dígitos")).max(20).optional()),
  cid10: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido").optional()),
});

/** Procedimento da consulta quando o profissional não escolheu: só onde a regra é inequívoca (médico no hospital = urgência; médico no ambulatório de especialidades = consulta especializada; demais profissionais de nível superior no especializado = consulta de nível superior). Na UBS (PAB) segue pelo e-SUS. */
export function procedimentoPadraoDaConsulta(tipoEstabelecimento: string, cbo: string | null, especializada = false): string | null {
  if (!cbo) return null;
  const medico = cbo.startsWith("225");
  if (tipoEstabelecimento === "HOSPITAL" && medico) return "0301060061";
  if ((tipoEstabelecimento === "ESPECIALIDADES" || especializada) && medico) return "0301010072"; // agenda marcada como especializada (SIGSS: proc_agco_especializada)
  if (tipoEstabelecimento === "ESPECIALIDADES" && ["2235", "2237", "2238", "2239", "2515", "2516"].some((p) => cbo.startsWith(p))) return "0301010048";
  return null; // fisioterapia (2236) e demais escolhem o procedimento explicitamente
}

/** CIAP-2 informados precisam existir no catálogo quando ele está carregado (base sem catálogo: não confere). */
async function conferirCiaps(db: Db, ciaps: string[] | undefined) {
  if (!ciaps?.length) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(ciap2);
  if (n === 0) return;
  const achados = new Set((await db.select({ c: ciap2.codigo }).from(ciap2).where(inArray(ciap2.codigo, ciaps))).map((x) => x.c));
  const faltam = ciaps.filter((c) => !achados.has(c));
  if (faltam.length) throw new Error(`CIAP-2 não consta no catálogo: ${faltam.join(", ")}`);
}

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
  await conferirCiaps(db, d.ciaps);
  for (const p of [d.procedimento, ...(d.procedimentosAdicionais ?? [])]) if (p && !(await buscarProcedimento(db, p))) throw new Error(`Procedimento ${p} não existe na tabela SIGTAP carregada`);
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
  await conferirCiaps(db, d.ciaps);
  for (const p of [d.procedimento, ...(d.procedimentosAdicionais ?? [])]) if (p && !(await buscarProcedimento(db, p))) throw new Error(`Procedimento ${p} não existe na tabela SIGTAP carregada`);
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
  z.uuid().parse(id);
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select()
      .from(atendimento)
      .where(and(eq(atendimento.id, id), eq(atendimento.profissionalId, ator.usuarioId), eq(atendimento.status, "RASCUNHO"), isNull(atendimento.excluidoEm)))
      .for("update");
    if (!a) throw new Error("Atendimento não encontrado, de outro profissional ou já finalizado");
    if (!a.avaliacao.trim() || !a.plano.trim()) throw new Error("Avaliação e plano são obrigatórios para finalizar");
    const agora = new Date();
    const [f] = await tx
      .update(atendimento)
      .set({ status: "FINALIZADO", finalizadoEm: agora, atualizadoEm: agora })
      .where(and(eq(atendimento.id, id), eq(atendimento.status, "RASCUNHO")))
      .returning();
    if (!f) throw new Error("Atendimento já finalizado");
    // A produção nasce aqui, com quem executou e em que unidade: é o que o BPA lê (nada é "descoberto" no fim do mês).
    const [prof] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, a.profissionalId));
    const [est] = await tx.select({ tipo: estabelecimento.tipo }).from(estabelecimento).where(eq(estabelecimento.id, a.estabelecimentoId));
    const [ag] = a.agendamentoId ? await tx.select({ esp: agendaHorario.especializada }).from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId)).where(eq(agendamento.id, a.agendamentoId)) : [];
    const principal = a.procedimento ?? procedimentoPadraoDaConsulta(est?.tipo ?? "", prof?.cbo ?? null, ag?.esp ?? false);
    if (principal && !a.procedimento) await tx.update(atendimento).set({ procedimento: principal }).where(eq(atendimento.id, id));
    const procs = [...new Set([principal, ...(a.procedimentosAdicionais ?? [])].filter((x): x is string => !!x))];
    await registrarProducao(tx as unknown as Db, procs.map((procedimento) => ({
      chave: `ATEND:${id}:${procedimento}`, estabelecimentoId: a.estabelecimentoId, cidadaoId: a.cidadaoId, profissionalId: a.profissionalId,
      cnsProfissional: prof?.cns ?? null, cbo: prof?.cbo ?? null, data: dataBrasilia(agora), procedimento, cid10: a.cid10,
      origem: "ATENDIMENTO", competenciaApresentacao: competenciaDe(agora),
    })));
    if (a.agendamentoId) {
      await tx.update(agendamento).set({ status: "CONSULTADO", atualizadoEm: agora }).where(and(eq(agendamento.id, a.agendamentoId), inArray(agendamento.status, ["AGENDADO", "CHEGOU"])));
    } else {
      const ini = inicioDoDiaNoFuso(dataBrasilia(agora));
      const fim = new Date(ini.getTime() + 86400000);
      const [agHoje] = await tx
        .select({ id: agendamento.id })
        .from(agendamento)
        .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
        .where(
          and(
            eq(agendamento.cidadaoId, a.cidadaoId),
            eq(agendaHorario.estabelecimentoId, a.estabelecimentoId),
            eq(agendaHorario.profissionalId, a.profissionalId),
            eq(agendamento.status, "CHEGOU"),
            gte(agendaHorario.inicio, ini),
            lt(agendaHorario.inicio, fim),
            isNull(agendamento.excluidoEm),
          ),
        )
        .orderBy(desc(agendaHorario.inicio))
        .limit(1);

      let alvoAgendamentoId: string | undefined = agHoje?.id;
      if (!alvoAgendamentoId) {
        const [triHoje] = await tx
          .select({ agendamentoId: triagem.agendamentoId })
          .from(triagem)
          .where(
            and(
              eq(triagem.cidadaoId, a.cidadaoId),
              eq(triagem.estabelecimentoId, a.estabelecimentoId),
              gte(triagem.medidaEm, ini),
              lt(triagem.medidaEm, fim),
              isNotNull(triagem.agendamentoId),
              isNull(triagem.excluidoEm),
            ),
          )
          .orderBy(desc(triagem.medidaEm))
          .limit(1);
        alvoAgendamentoId = triHoje?.agendamentoId ?? undefined;
      }

      if (alvoAgendamentoId) {
        await tx
          .update(agendamento)
          .set({ status: "CONSULTADO", atualizadoEm: agora })
          .where(and(eq(agendamento.id, alvoAgendamentoId), eq(agendamento.status, "CHEGOU"), isNull(agendamento.excluidoEm)));
      }
    }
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

const avulsoSchema = z.object({
  cidadaoId: z.uuid(),
  procedimento: z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos"),
  quantidade: z.coerce.number().int().min(1).max(99).default(1),
  cid10: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido").optional()),
});

/** Procedimento feito fora de uma consulta (glicemia capilar, curativo, nebulização, administração de medicamento...): vira produção do executor, sem prontuário. */
export async function registrarProcedimentoAvulso(db: Db, ator: Ator, entrada: z.input<typeof avulsoSchema>) {
  exigir(ator.perfil, "evolucao:escrever");
  const d = avulsoSchema.parse(entrada);
  await cidadaoAtivo(db, d.cidadaoId);
  if (!(await buscarProcedimento(db, d.procedimento))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  const agora = new Date();
  const [prof] = await db.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, ator.usuarioId));
  const chave = `AVULSO:${crypto.randomUUID()}`;
  await db.transaction(async (tx) => {
    await registrarProducao(tx as unknown as Db, [{
      chave, estabelecimentoId: ator.estabelecimentoId, cidadaoId: d.cidadaoId, profissionalId: ator.usuarioId, cnsProfissional: prof?.cns ?? null, cbo: prof?.cbo ?? null,
      data: dataBrasilia(agora), procedimento: d.procedimento, quantidade: d.quantidade, cid10: d.cid10 ?? null, origem: "PROCEDIMENTO", competenciaApresentacao: competenciaDe(agora),
    }]);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "producao_ambulatorial", entidadeId: ator.estabelecimentoId, acao: "INCLUSAO", depois: { chave, procedimento: d.procedimento } });
  });
  return { chave };
}
