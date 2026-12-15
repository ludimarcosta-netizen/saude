import { and, desc, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendaHorario, agendamento, auditLog, chamadaAtendimento, cidadao, estabelecimento, medicacaoAtendimento, medicacaoDose, registroEnfermagem, usuario } from "@/db/schema";
import { inicioDoDiaNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { definirLocalPresenca } from "./presenca";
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

/** Coloca o paciente em observação no P.A./Sala de Medicação (reaproveita agendamento de hoje ou cria entrada imediata). */
export async function colocarEmObservacao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(cidadaoId);
  await cidadaoAtivo(db, cidadaoId);
  const agora = new Date();
  const ini = inicioDoDiaNoFuso(dataBrasilia(agora));
  const fim = new Date(ini.getTime() + 86400000);

  return db.transaction(async (tx) => {
    const [existente] = await tx
      .select({ id: agendamento.id, status: agendamento.status })
      .from(agendamento)
      .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(
        and(
          eq(agendamento.cidadaoId, cidadaoId),
          eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId),
          inArray(agendamento.status, ["AGENDADO", "CHEGOU", "CONSULTADO"]),
          gte(agendaHorario.inicio, ini),
          lt(agendaHorario.inicio, fim),
          isNull(agendamento.excluidoEm),
        ),
      )
      .orderBy(desc(agendaHorario.inicio))
      .limit(1);

    if (existente) {
      const [upd] = await tx
        .update(agendamento)
        .set({ emObservacao: true, altaObservacaoEm: null, atualizadoEm: agora })
        .where(eq(agendamento.id, existente.id))
        .returning();
      await tx.insert(auditLog).values({
        usuarioId: ator.usuarioId,
        estabelecimentoId: ator.estabelecimentoId,
        perfil: ator.perfil,
        entidade: "agendamento",
        entidadeId: existente.id,
        acao: "ALTERACAO",
        depois: { emObservacao: true },
      });
      return upd;
    }

    let horarioId: string | undefined;
    for (let k = 0; k < 10; k++) {
      const [h] = await tx
        .insert(agendaHorario)
        .values({
          estabelecimentoId: ator.estabelecimentoId,
          profissionalId: ator.usuarioId,
          inicio: new Date(agora.getTime() + k * 1000),
          duracaoMin: 15,
          atividade: "CONSULTA",
        })
        .onConflictDoNothing()
        .returning({ id: agendaHorario.id });
      if (h) {
        horarioId = h.id;
        break;
      }
    }
    if (!horarioId) throw new Error("Não foi possível reservar horário de observação");

    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(agendamento)
      .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(
        and(
          eq(agendaHorario.profissionalId, ator.usuarioId),
          gte(agendaHorario.inicio, ini),
          lt(agendaHorario.inicio, fim),
          ne(agendamento.status, "CANCELADO"),
          isNull(agendamento.excluidoEm),
        ),
      );

    const [novo] = await tx
      .insert(agendamento)
      .values({
        horarioId,
        cidadaoId,
        status: "CHEGOU",
        chegouEm: agora,
        urgencia: true,
        emObservacao: true,
        ficha: n + 1,
        origemEstabelecimentoId: ator.estabelecimentoId,
      })
      .returning();

    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "agendamento",
      entidadeId: novo.id,
      acao: "INCLUSAO",
      depois: { cidadaoId, emObservacao: true },
    });
    return novo;
  });
}

/** Encerra a observação P.A. do paciente (SIGSS agco_is_alta_observacao). */
export async function darAltaObservacao(db: Db, ator: Ator, agendamentoId: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(agendamentoId);
  const agora = new Date();
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: agendamento.id })
      .from(agendamento)
      .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .where(
        and(
          eq(agendamento.id, agendamentoId),
          eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId),
          eq(agendamento.emObservacao, true),
          isNull(agendamento.altaObservacaoEm),
          isNull(agendamento.excluidoEm),
        ),
      )
      .limit(1);
    if (!row) throw new Error("Paciente não está em observação ativa nesta unidade");
    const [upd] = await tx
      .update(agendamento)
      .set({ emObservacao: false, altaObservacaoEm: agora, atualizadoEm: agora })
      .where(eq(agendamento.id, agendamentoId))
      .returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "agendamento",
      entidadeId: agendamentoId,
      acao: "ALTERACAO",
      antes: { emObservacao: true },
      depois: { emObservacao: false, altaObservacaoEm: agora },
    });
    return upd;
  });
}

export type ItemFilaPA = {
  cidadaoId: string;
  paciente: string;
  nascimento: string;
  cns: string | null;
  emObservacao: boolean;
  agendamentoObservacaoId: string | null;
  horaObservacao: Date | null;
  medicacoes: {
    id: string;
    medicamento: string;
    posologia: string;
    via: string | null;
    prescritaEm: Date;
    prescritor: string;
    dosesCount: number;
    ultimaDoseEm: Date | null;
  }[];
};

/** Fila unificada da Sala de Medicação e Observação P.A. da unidade (SIGSS Acompanhamento P.A.). */
export async function filaProntoAtendimento(db: Db, ator: Ator, dia: string): Promise<ItemFilaPA[]> {
  exigir(ator.perfil, "prontuario:ler");
  const d = z.iso.date().parse(dia);
  const ini = inicioDoDiaNoFuso(d);
  const iniJanela = new Date(ini.getTime() - 12 * 3600000);
  const fim = new Date(ini.getTime() + 86400000);

  const [meds, obsRows] = await Promise.all([
    db
      .select({
        m: medicacaoAtendimento,
        paciente: cidadao.nome,
        nascimento: cidadao.nascimento,
        cns: cidadao.cns,
        prescritor: usuario.nome,
      })
      .from(medicacaoAtendimento)
      .innerJoin(cidadao, eq(cidadao.id, medicacaoAtendimento.cidadaoId))
      .innerJoin(usuario, eq(usuario.id, medicacaoAtendimento.prescritorId))
      .where(
        and(
          eq(medicacaoAtendimento.estabelecimentoId, ator.estabelecimentoId),
          eq(medicacaoAtendimento.status, "ATIVA"),
          gte(medicacaoAtendimento.prescritaEm, iniJanela),
          lt(medicacaoAtendimento.prescritaEm, fim),
          isNull(medicacaoAtendimento.excluidoEm),
        ),
      )
      .orderBy(desc(medicacaoAtendimento.prescritaEm)),
    db
      .select({
        agendamentoId: agendamento.id,
        cidadaoId: agendamento.cidadaoId,
        paciente: cidadao.nome,
        nascimento: cidadao.nascimento,
        cns: cidadao.cns,
        hora: agendaHorario.inicio,
      })
      .from(agendamento)
      .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
      .innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId))
      .where(
        and(
          eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId),
          eq(agendamento.emObservacao, true),
          isNull(agendamento.altaObservacaoEm),
          gte(agendaHorario.inicio, iniJanela),
          lt(agendaHorario.inicio, fim),
          isNull(agendamento.excluidoEm),
        ),
      )
      .orderBy(desc(agendaHorario.inicio)),
  ]);

  const doses = meds.length
    ? await db
        .select()
        .from(medicacaoDose)
        .where(inArray(medicacaoDose.medicacaoId, meds.map((x) => x.m.id)))
        .orderBy(desc(medicacaoDose.administradaEm))
    : [];

  const porPac = new Map<string, ItemFilaPA>();
  for (const o of obsRows) {
    if (!porPac.has(o.cidadaoId)) {
      porPac.set(o.cidadaoId, {
        cidadaoId: o.cidadaoId,
        paciente: o.paciente,
        nascimento: o.nascimento,
        cns: o.cns,
        emObservacao: true,
        agendamentoObservacaoId: o.agendamentoId,
        horaObservacao: o.hora,
        medicacoes: [],
      });
    }
  }
  for (const { m, paciente, nascimento, cns, prescritor } of meds) {
    const item = porPac.get(m.cidadaoId) ?? {
      cidadaoId: m.cidadaoId,
      paciente,
      nascimento,
      cns,
      emObservacao: false,
      agendamentoObservacaoId: null,
      horaObservacao: null,
      medicacoes: [],
    };
    const ds = doses.filter((x) => x.medicacaoId === m.id);
    item.medicacoes.push({
      id: m.id,
      medicamento: m.medicamento,
      posologia: m.posologia,
      via: m.via,
      prescritaEm: m.prescritaEm,
      prescritor,
      dosesCount: ds.length,
      ultimaDoseEm: ds[0]?.administradaEm ?? null,
    });
    porPac.set(m.cidadaoId, item);
  }

  await db.insert(auditLog).values({
    usuarioId: ator.usuarioId,
    estabelecimentoId: ator.estabelecimentoId,
    perfil: ator.perfil,
    entidade: "pronto_atendimento",
    entidadeId: ator.estabelecimentoId,
    acao: "LEITURA",
    depois: { dia: d },
  });

  return [...porPac.values()].sort((a, b) => {
    const aPend = a.medicacoes.some((m) => m.dosesCount === 0) ? 0 : 1;
    const bPend = b.medicacoes.some((m) => m.dosesCount === 0) ? 0 : 1;
    if (aPend !== bPend) return aPend - bPend;
    if (a.emObservacao !== b.emObservacao) return a.emObservacao ? -1 : 1;
    return a.paciente.localeCompare(b.paciente, "pt-BR");
  });
}

/** Chama paciente no painel para a Sala de Medicação / P.A. (independente da fila de triagem). */
export async function chamarParaMedicacao(db: Db, ator: Ator, cidadaoId: string, local: string) {
  exigir(ator.perfil, "fila:chamar");
  const d = z
    .object({ id: z.uuid(), local: z.string().trim().min(1, "Informe o local da medicação").max(60) })
    .parse({ id: cidadaoId, local });
  await cidadaoAtivo(db, d.id);
  const [c] = await db
    .insert(chamadaAtendimento)
    .values({ cidadaoId: d.id, estabelecimentoId: ator.estabelecimentoId, chamadoPorId: ator.usuarioId, local: d.local, etapa: "CONSULTA" })
    .returning();
  await definirLocalPresenca(db, ator, d.local).catch(() => {});
  await db.insert(auditLog).values({
    usuarioId: ator.usuarioId,
    entidade: "chamada_atendimento",
    entidadeId: c.id,
    acao: "INCLUSAO",
    depois: { cidadaoId: d.id, local: d.local, setor: "MEDICACAO" },
  });
  return c;
}
