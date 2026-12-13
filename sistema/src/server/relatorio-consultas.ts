import { and, asc, eq, gte, lt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { agendaHorario, agendamento, auditLog, cidadao, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const SITUACOES = ["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU", "CANCELADO"] as const;
export const AGRUPAMENTOS = { PROFISSIONAL: "Profissional", ESPECIALIDADE: "Especialidade (CBO)", DIA: "Dia", SITUACAO: "Situação", SEXO: "Sexo", FAIXA_ETARIA: "Faixa etária" } as const;
const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);

export const filtroConsultasSchema = z.object({
  de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inicial inválida"), ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data final inválida"),
  profissionalId: z.preprocess(vazio, z.uuid().optional()),
  cbo: z.preprocess(vazio, z.string().regex(/^\d{6}$/, "CBO tem 6 dígitos").optional()),
  situacao: z.preprocess(vazio, z.enum(SITUACOES).optional()),
  sexo: z.preprocess(vazio, z.enum(["M", "F"]).optional()),
  idadeMin: z.preprocess(vazio, z.coerce.number().int().min(0).max(130).optional()), idadeMax: z.preprocess(vazio, z.coerce.number().int().min(0).max(130).optional()),
  urgencia: z.preprocess(vazio, z.enum(["S", "N"]).optional()), demandaImediata: z.preprocess(vazio, z.enum(["S", "N"]).optional()), encaixe: z.preprocess(vazio, z.enum(["S", "N"]).optional()),
  agrupar: z.enum(Object.keys(AGRUPAMENTOS) as [keyof typeof AGRUPAMENTOS, ...(keyof typeof AGRUPAMENTOS)[]]).default("PROFISSIONAL"),
  analitico: z.boolean().default(false),
}).refine((v) => v.de <= v.ate, { message: "A data inicial não pode ser depois da final", path: ["ate"] })
  .refine((v) => (Date.parse(v.ate) - Date.parse(v.de)) / 86400000 <= 366, { message: "Período de no máximo 366 dias", path: ["ate"] })
  .refine((v) => v.idadeMin === undefined || v.idadeMax === undefined || v.idadeMin <= v.idadeMax, { message: "Idade mínima maior que a máxima", path: ["idadeMax"] });

/**
 * Relatório de consultas da unidade por agendamento (SIGSS: Relatórios › Consultas): período, profissional, especialidade (CBO do profissional), situação, sexo, idade, urgência,
 * demanda imediata e encaixe; sintético (grupos com a contagem por situação) e, opcionalmente, analítico (até 500 linhas, com o nome do paciente). Leitura auditada.
 */
export async function relatorioConsultasAgenda(db: Db, ator: Ator, entrada: z.input<typeof filtroConsultasSchema>) {
  exigir(ator.perfil, "prontuario:ler");
  const f = filtroConsultasSchema.parse(entrada);
  const ini = new Date(`${f.de}T00:00:00-03:00`), fim = new Date(new Date(`${f.ate}T00:00:00-03:00`).getTime() + 86400000);
  const idade = sql<number>`date_part('year', age((${agendaHorario.inicio} at time zone 'America/Sao_Paulo')::date, ${cidadao.nascimento}))::int`;
  const dia = sql<string>`to_char(${agendaHorario.inicio} at time zone 'America/Sao_Paulo', 'YYYY-MM-DD')`;
  const cond: (SQL | undefined)[] = [eq(agendaHorario.estabelecimentoId, ator.estabelecimentoId), gte(agendaHorario.inicio, ini), lt(agendaHorario.inicio, fim),
    f.profissionalId ? eq(agendaHorario.profissionalId, f.profissionalId) : undefined, f.cbo ? eq(usuario.cbo, f.cbo) : undefined, f.situacao ? eq(agendamento.status, f.situacao) : undefined,
    f.sexo ? eq(cidadao.sexo, f.sexo) : undefined, f.idadeMin !== undefined ? sql`${idade} >= ${f.idadeMin}` : undefined, f.idadeMax !== undefined ? sql`${idade} <= ${f.idadeMax}` : undefined,
    f.urgencia ? eq(agendamento.urgencia, f.urgencia === "S") : undefined, f.demandaImediata ? eq(agendamento.demandaImediata, f.demandaImediata === "S") : undefined, f.encaixe ? eq(agendamento.encaixe, f.encaixe === "S") : undefined];
  const chave: Record<typeof f.agrupar, SQL<string>> = {
    PROFISSIONAL: sql<string>`${usuario.nome}`, ESPECIALIDADE: sql<string>`coalesce(${usuario.cbo}, 'sem CBO')`, DIA: dia, SITUACAO: sql<string>`${agendamento.status}`, SEXO: sql<string>`${cidadao.sexo}`,
    FAIXA_ETARIA: sql<string>`case when ${idade} < 1 then '0 a 11 meses' when ${idade} < 5 then '1 a 4 anos' when ${idade} < 12 then '5 a 11 anos' when ${idade} < 18 then '12 a 17 anos' when ${idade} < 40 then '18 a 39 anos' when ${idade} < 60 then '40 a 59 anos' else '60 anos ou mais' end`,
  };
  const conta = (s: string) => sql<number>`count(*) filter (where ${agendamento.status} = ${s})::int`;
  const grupos = await db.select({ chave: chave[f.agrupar], total: sql<number>`count(*)::int`, agendado: conta("AGENDADO"), chegou: conta("CHEGOU"), consultado: conta("CONSULTADO"), faltou: conta("FALTOU"), cancelado: conta("CANCELADO") })
    .from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId)).innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId)).innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId))
    .where(and(...cond)).groupBy(chave[f.agrupar]).orderBy(f.agrupar === "DIA" ? asc(chave.DIA) : sql`count(*) desc`, asc(chave[f.agrupar]));
  const linhas = f.analitico ? await db.select({ dia, hora: sql<string>`to_char(${agendaHorario.inicio} at time zone 'America/Sao_Paulo', 'HH24:MI')`, paciente: cidadao.nome, profissional: usuario.nome, cbo: usuario.cbo, situacao: agendamento.status,
      urgencia: agendamento.urgencia, demandaImediata: agendamento.demandaImediata, encaixe: agendamento.encaixe, motivoCancelamento: agendamento.motivoCancelamento })
    .from(agendamento).innerJoin(agendaHorario, eq(agendaHorario.id, agendamento.horarioId)).innerJoin(usuario, eq(usuario.id, agendaHorario.profissionalId)).innerJoin(cidadao, eq(cidadao.id, agendamento.cidadaoId))
    .where(and(...cond)).orderBy(asc(agendaHorario.inicio), asc(cidadao.nome)).limit(500) : [];
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "relatorio", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: "consultas_agenda", agrupar: f.agrupar, analitico: f.analitico } });
  const soma = (k: "total" | "agendado" | "chegou" | "consultado" | "faltou" | "cancelado") => grupos.reduce((a, g) => a + g[k], 0);
  return { filtro: f, grupos, totais: { total: soma("total"), agendado: soma("agendado"), chegou: soma("chegou"), consultado: soma("consultado"), faltou: soma("faltou"), cancelado: soma("cancelado") }, linhas, truncado: f.analitico && linhas.length === 500 };
}
