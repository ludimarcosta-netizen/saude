import { and, asc, desc, eq, gte, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acesso, agendaHorario, agendamento, auditLog, cidadao, protocoloRisco, triagem, usuario } from "@/db/schema";
import { formatarDataNoFuso, inicioDoDiaNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { presencasAtivasNaUnidade } from "./presenca";
import { exigir } from "./rbac";

export type ProfissionalDestino = {
  id: string;
  nome: string;
  cbo: string | null;
  grupo: "MEDICO" | "EQUIPE";
  emAtendimento: boolean;
  localAtendimento: string | null;
};

type TxTriagem = Pick<Db, "select" | "insert" | "update">;

// Faixas fisiologicamente plausíveis: barram erro de digitação (ex.: 800 kg), não fazem diagnóstico.
// Aceita vírgula decimal ("70,5"), que é o que o formulário sugere.
const vazio = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : typeof v === "string" ? v.trim().replace(",", ".") : v);
const num = (min: number, max: number, msg: string) => z.preprocess(vazio, z.coerce.number().min(min, msg).max(max, msg).optional());
const inteiro = (min: number, max: number, msg: string) => z.preprocess(vazio, z.coerce.number().int().min(min, msg).max(max, msg).optional());
export const triagemSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.uuid().optional(),
  profissionalDestinoId: z.preprocess(vazio, z.uuid("Profissional de destino inválido").optional()),
  pesoKg: num(0.3, 400, "Peso entre 0,3 e 400 kg"),
  alturaCm: num(20, 250, "Altura entre 20 e 250 cm"),
  temperaturaC: num(30, 45, "Temperatura entre 30 e 45 °C"),
  paSistolica: inteiro(40, 300, "PA sistólica entre 40 e 300"),
  paDiastolica: inteiro(20, 200, "PA diastólica entre 20 e 200"),
  frequenciaCardiaca: inteiro(20, 300, "FC entre 20 e 300"),
  frequenciaRespiratoria: inteiro(4, 100, "FR entre 4 e 100"),
  saturacaoO2: inteiro(30, 100, "Saturação entre 30 e 100"),
  glicemia: inteiro(10, 1500, "Glicemia entre 10 e 1500"),
  glicemiaTipo: z.preprocess(vazio, z.coerce.number().int().min(0, "Tipo de glicemia inválido").max(3, "Tipo de glicemia inválido").optional()),
  perimetroCefalicoCm: num(15, 70, "Perímetro cefálico entre 15 e 70 cm"),
  cinturaCm: num(20, 300, "Cintura entre 20 e 300 cm"),
  quadrilCm: num(20, 300, "Quadril entre 20 e 300 cm"),
  reguaDor: inteiro(0, 10, "Régua de dor entre 0 e 10"),
  risco: z.preprocess(vazio, z.enum(["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"]).optional()),
  observacao: z.string().trim().max(1000).optional(),
  protocoloCodigo: z.preprocess(vazio, z.string().regex(/^\d{2}$/, "Protocolo inválido").optional()),
  discriminadores: z.preprocess((v) => (Array.isArray(v) ? v : v === undefined || v === "" ? [] : [v]), z.array(z.string().trim().min(1).max(200)).max(30, "Discriminadores demais").default([])),
}).refine((d) => d.glicemiaTipo === undefined || d.glicemia !== undefined, { message: "Informe a glicemia para registrar o tipo" })
  .refine((d) => (d.paSistolica === undefined) === (d.paDiastolica === undefined), { message: "Informe as duas pressões (sistólica e diastólica)" })
  .refine((d) => d.paSistolica === undefined || d.paDiastolica === undefined || d.paSistolica > d.paDiastolica, { message: "Sistólica deve ser maior que a diastólica" })
  .refine((d) => Object.entries(d).some(([k, v]) => !["cidadaoId", "atendimentoId", "observacao", "risco", "protocoloCodigo", "discriminadores", "glicemiaTipo", "profissionalDestinoId"].includes(k) && v !== undefined), { message: "Informe ao menos uma medida" });

/**
 * Garante o agendamento de destino na rotina da triagem (espelho de SIGSS tb_triagem_enfermagem.agco_idp -> tb_agendamento_consulta):
 * valida profissional ativo com acesso na unidade, reaproveita agendamento ativo do mesmo dia/profissional ou cria um encaixe imediato com urgência.
 */
export async function encaminharAgendamentoDaTriagem(
  tx: TxTriagem,
  ator: Ator,
  opts: { cidadaoId: string; profissionalDestinoId: string; risco: string | null; observacao: string | null; agora: Date },
) {
  const [dest] = await tx
    .select({ id: usuario.id, nome: usuario.nome })
    .from(usuario)
    .innerJoin(acesso, eq(acesso.usuarioId, usuario.id))
    .where(
      and(
        eq(usuario.id, opts.profissionalDestinoId),
        eq(usuario.ativo, true),
        isNull(usuario.excluidoEm),
        eq(acesso.estabelecimentoId, ator.estabelecimentoId),
        isNull(acesso.excluidoEm),
      ),
    )
    .limit(1);
  if (!dest) throw new Error("Profissional de destino inativo ou sem acesso a esta unidade");

  const ini = inicioDoDiaNoFuso(formatarDataNoFuso(opts.agora));
  const fim = new Date(ini.getTime() + 86400000);

  const [existente] = await tx
    .select({ id: agendamento.id, status: agendamento.status, chegouEm: agendamento.chegouEm, risco: agendamento.risco })
    .from(agendamento)
    .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
    .where(
      and(
        eq(agendamento.cidadaoId, opts.cidadaoId),
        eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId),
        eq(agendaHorario.profissionalId, dest.id),
        gte(agendaHorario.inicio, ini),
        lt(agendaHorario.inicio, fim),
        inArray(agendamento.status, ["AGENDADO", "CHEGOU"]),
        isNull(agendamento.excluidoEm),
        isNull(agendaHorario.excluidoEm),
      ),
    )
    .orderBy(asc(agendaHorario.inicio))
    .limit(1);

  if (existente) {
    const novoRisco = opts.risco ?? existente.risco;
    await tx
      .update(agendamento)
      .set({ status: "CHEGOU", chegouEm: existente.chegouEm ?? opts.agora, risco: novoRisco, atualizadoEm: opts.agora })
      .where(eq(agendamento.id, existente.id));
    return { agendamentoId: existente.id, profissionalDestinoNome: dest.nome };
  }

  let horarioId: string | undefined;
  for (let k = 0; k < 10; k++) {
    const [h] = await tx
      .insert(agendaHorario)
      .values({
        estabelecimentoId: ator.estabelecimentoId,
        profissionalId: dest.id,
        inicio: new Date(opts.agora.getTime() + k * 1000),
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
  if (!horarioId) throw new Error("Não foi possível reservar horário de encaminhamento");

  const [{ n }] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(agendamento)
    .innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId))
    .where(
      and(
        eq(agendaHorario.profissionalId, dest.id),
        gte(agendaHorario.inicio, ini),
        lt(agendaHorario.inicio, fim),
        ne(agendamento.status, "CANCELADO"),
        isNull(agendamento.excluidoEm),
      ),
    );

  const [ag] = await tx
    .insert(agendamento)
    .values({
      horarioId,
      cidadaoId: opts.cidadaoId,
      status: "CHEGOU",
      chegouEm: opts.agora,
      risco: opts.risco,
      urgencia: true,
      demandaImediata: false,
      encaixe: false,
      observacao: opts.observacao,
      ficha: n + 1,
      origemEstabelecimentoId: ator.estabelecimentoId,
    })
    .returning({ id: agendamento.id });

  await tx.insert(auditLog).values({
    usuarioId: ator.usuarioId,
    entidade: "agendamento",
    entidadeId: ag.id,
    acao: "INCLUSAO",
    depois: { id: ag.id, cidadaoId: opts.cidadaoId, origem: "TRIAGEM", profissionalDestinoId: dest.id },
  });

  return { agendamentoId: ag.id, profissionalDestinoNome: dest.nome };
}

export async function registrarTriagem(db: Db, ator: Ator, entrada: z.input<typeof triagemSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = triagemSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  const s = (v?: number) => (v === undefined ? null : String(v));
  if (d.discriminadores.length && !d.protocoloCodigo) throw new Error("Escolha o protocolo de classificação dos discriminadores");
  if (d.protocoloCodigo) {
    const [pr] = await db.select().from(protocoloRisco).where(eq(protocoloRisco.codigo, d.protocoloCodigo));
    if (!pr) throw new Error("Protocolo de classificação não encontrado");
    const validos = new Set([...pr.vermelho, ...pr.laranja, ...pr.amarelo, ...pr.verde, ...pr.azul]);
    const estranho = d.discriminadores.find((x) => !validos.has(x));
    if (estranho) throw new Error(`Discriminador "${estranho.slice(0, 40)}" não pertence ao protocolo ${pr.nome}`);
  }
  return db.transaction(async (tx) => {
    const agora = new Date();
    const enc = d.profissionalDestinoId
      ? await encaminharAgendamentoDaTriagem(tx, ator, {
          cidadaoId: d.cidadaoId,
          profissionalDestinoId: d.profissionalDestinoId,
          risco: d.risco ?? null,
          observacao: d.observacao || null,
          agora,
        })
      : null;

    const [t] = await tx.insert(triagem).values({
      cidadaoId: d.cidadaoId, atendimentoId: d.atendimentoId, profissionalId: ator.usuarioId,
      profissionalDestinoId: d.profissionalDestinoId ?? null, agendamentoId: enc?.agendamentoId ?? null,
      estabelecimentoId: ator.estabelecimentoId, medidaEm: agora,
      pesoKg: s(d.pesoKg), alturaCm: s(d.alturaCm), temperaturaC: s(d.temperaturaC), paSistolica: d.paSistolica ?? null, paDiastolica: d.paDiastolica ?? null,
      frequenciaCardiaca: d.frequenciaCardiaca ?? null, frequenciaRespiratoria: d.frequenciaRespiratoria ?? null, saturacaoO2: d.saturacaoO2 ?? null, glicemia: d.glicemia ?? null, glicemiaTipo: d.glicemia === undefined ? null : d.glicemiaTipo ?? null,
      perimetroCefalicoCm: s(d.perimetroCefalicoCm), cinturaCm: s(d.cinturaCm), quadrilCm: s(d.quadrilCm), reguaDor: d.reguaDor ?? null, risco: d.risco ?? null, observacao: d.observacao || null, protocoloCodigo: d.protocoloCodigo ?? null, sintomas: d.discriminadores.length ? [...new Set(d.discriminadores)].join(" # ") : null,
    }).returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      entidade: "triagem",
      entidadeId: t.id,
      acao: "INCLUSAO",
      depois: { id: t.id, cidadaoId: d.cidadaoId, profissionalDestinoId: t.profissionalDestinoId, agendamentoId: t.agendamentoId },
    });
    return t;
  });
}

/** Profissionais clínicos ativos com acesso à unidade para seleção de destino na triagem (suporta perfis clínicos e CBOs migrados), sinalizando quem está em atendimento no CNES agora. */
export async function profissionaisDestinoDaUnidade(db: Db, ator: Ator): Promise<ProfissionalDestino[]> {
  exigir(ator.perfil, "prontuario:ler");
  const [rows, presencas] = await Promise.all([
    db
      .select({ id: usuario.id, nome: usuario.nome, cbo: usuario.cbo, perfil: acesso.perfil })
      .from(usuario)
      .innerJoin(acesso, eq(acesso.usuarioId, usuario.id))
      .where(
        and(
          eq(acesso.estabelecimentoId, ator.estabelecimentoId),
          isNull(acesso.excluidoEm),
          eq(usuario.ativo, true),
          isNull(usuario.excluidoEm),
          or(inArray(acesso.perfil, ["MEDICO", "ENFERMEIRO", "ADMIN"]), sql`${usuario.cbo} ~ '^(22|251|322)'`),
        ),
      ),
    presencasAtivasNaUnidade(db, ator.estabelecimentoId),
  ]);

  const porId = new Map<string, ProfissionalDestino & { pesoGrupo: number }>();
  for (const r of rows) {
    const medico = Boolean(r.cbo?.startsWith("225") || r.perfil === "MEDICO");
    const peso = medico ? 0 : /^(223|224|221|251)/.test(r.cbo ?? "") || r.perfil === "ENFERMEIRO" ? 1 : 2;
    const emAtendimento = presencas.has(r.id);
    const localAtendimento = presencas.get(r.id) ?? null;
    const prev = porId.get(r.id);
    if (!prev || peso < prev.pesoGrupo) {
      porId.set(r.id, {
        id: r.id,
        nome: r.nome,
        cbo: r.cbo ?? null,
        grupo: medico ? "MEDICO" : "EQUIPE",
        emAtendimento,
        localAtendimento,
        pesoGrupo: peso,
      });
    }
  }

  return [...porId.values()]
    .sort((a, b) => Number(b.emAtendimento) - Number(a.emAtendimento) || a.pesoGrupo - b.pesoGrupo || a.nome.localeCompare(b.nome, "pt-BR"))
    .map(({ id, nome, cbo, grupo, emAtendimento, localAtendimento }) => ({ id, nome, cbo, grupo, emAtendimento, localAtendimento }));
}

export async function triagensDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const rows = await db
    .select({ t: triagem, profissionalDestinoNome: usuario.nome })
    .from(triagem)
    .leftJoin(usuario, eq(usuario.id, triagem.profissionalDestinoId))
    .where(and(eq(triagem.cidadaoId, cidadaoId), isNull(triagem.excluidoEm)))
    .orderBy(desc(triagem.medidaEm))
    .limit(10);
  return rows.map((r) => ({ ...r.t, profissionalDestinoNome: r.profissionalDestinoNome ?? null }));
}

/** IMC (kg/m²) com uma casa; nulo se faltar peso ou altura. */
export function imc(pesoKg: string | number | null, alturaCm: string | number | null): number | null {
  const p = Number(pesoKg), a = Number(alturaCm) / 100;
  return p > 0 && a > 0 ? Math.round((p / (a * a)) * 10) / 10 : null;
}

/** Protocolos de classificação de risco (52), com os discriminadores de cada cor, para a tela da triagem. */
export async function protocolosDeRisco(db: Db, ator: Ator) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(protocoloRisco).orderBy(protocoloRisco.codigo);
}
