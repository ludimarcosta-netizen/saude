import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, gestacao, gestacaoConsulta } from "@/db/schema";
import { fusoPadrao, hojeNoFuso, inicioDoDiaNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const RISCOS_GESTACIONAIS = ["HABITUAL", "INTERMEDIARIO", "ALTO"] as const;
export const DESFECHOS = ["PARTO_VAGINAL", "PARTO_CESAREO", "ABORTO", "OUTRO"] as const;
export const ANTECEDENTES = ["CARDIOPATIA", "DIABETES", "DOENCA_MENTAL", "ECLAMPSIA", "HIPERTENSAO", "PRE_ECLAMPSIA", "TROMBOEMBOLISMO"] as const;
export const FATORES_RISCO = ["ALCOOL", "CIGARRO", "DROGAS", "VIOLENCIA_DOMESTICA", "CARDIOPATIA", "DIABETES_GESTACIONAL", "ECLAMPSIA", "HIPERTENSAO", "PRE_ECLAMPSIA", "HIV", "CIUR", "ISOIMUNIZACAO", "OLIGO_POLIDRAMNIO", "INCONTINENCIA_CERVICAL", "INFECCAO_URINARIA", "POSDATISMO", "ROTURA_MEMBRANAS", "PARTO_PREMATURO", "USO_INSULINA"] as const;
export const TIPOS_GRAVIDEZ = ["UNICA", "GEMELAR", "TRIPLA_OU_MAIS", "IGNORADO"] as const;
export const INTERCORRENCIAS = ["FEBRE", "HEMORRAGIA", "INFECCAO", "PROBLEMA_MAMA"] as const;
const lista = <T extends readonly [string, ...string[]]>(v: T) => z.preprocess((x) => (x === "" || x == null ? [] : Array.isArray(x) ? x : [x]), z.array(z.enum(v)).default([]));
const vazio = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : v);
const cont = z.preprocess((v) => (v === "" || v === null || v === undefined ? 0 : v), z.coerce.number().int().min(0).max(30));

export const gestacaoSchema = z.object({
  cidadaoId: z.uuid(),
  dum: z.iso.date(),
  risco: z.preprocess(vazio, z.enum(RISCOS_GESTACIONAIS).default("HABITUAL")),
  gestacoesPrevias: cont, partosVaginais: cont, cesareas: cont, abortos: cont,
  nascidosVivos: cont, nascidosMortos: cont, vivem: cont, rnMaior4500: cont, mortosPrimeiraSemana: cont, mortosAposPrimeiraSemana: cont, partosDomiciliares: cont,
  gravidezPlanejada: z.preprocess((v) => (v === "S" || v === "true" || v === true ? true : v === "N" || v === "false" || v === false ? false : undefined), z.boolean().optional()),
  desfechoMenosUmAno: z.preprocess((v) => (v === "S" || v === "true" || v === true ? true : v === "N" || v === "false" || v === false ? false : undefined), z.boolean().optional()),
  tipoGravidez: z.preprocess(vazio, z.enum(TIPOS_GRAVIDEZ).optional()),
  antecedentes: lista(ANTECEDENTES), fatoresRisco: lista(FATORES_RISCO),
  observacao: z.preprocess(vazio, z.string().trim().max(1000).optional()),
});

const hojeBr = () => hojeNoFuso();
const somarDias = (dia: string, n: number) => new Date(new Date(`${dia}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

export async function registrarGestacao(db: Db, ator: Ator, entrada: z.input<typeof gestacaoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = gestacaoSchema.parse(entrada);
  const hoje = hojeBr();
  if (d.dum > hoje) throw new Error("DUM no futuro");
  if (d.dum < somarDias(hoje, -300)) throw new Error("DUM com mais de 300 dias: confira a data ou registre o desfecho");
  const [c] = await db.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadã inativa ou inexistente");
  if (c.sexo !== "F") throw new Error("Gestação só pode ser registrada para paciente do sexo feminino");
  try {
    return await db.transaction(async (tx) => {
      const [g] = await tx.insert(gestacao).values({ ...d, estabelecimentoId: ator.estabelecimentoId, dpp: somarDias(d.dum, 280) }).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "gestacao", entidadeId: g.id, acao: "INCLUSAO", depois: { id: g.id, cidadaoId: d.cidadaoId, dum: d.dum, risco: d.risco } });
      return g;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505" || (e as { cause?: { code?: string } }).cause?.code === "23505") throw new Error("Esta paciente já tem uma gestação ativa");
    throw e;
  }
}

export async function encerrarGestacao(db: Db, ator: Ator, id: string, entrada: { desfecho: string; data?: string; localParto?: string; intercorrencias?: string[] }) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const desfecho = z.enum(DESFECHOS).parse(entrada.desfecho);
  const localParto = z.preprocess(vazio, z.enum(["HOSPITAL", "DOMICILIO", "OUTRO"]).optional()).parse(entrada.localParto);
  const intercorrencias = lista(INTERCORRENCIAS).parse(entrada.intercorrencias);
  const data = z.preprocess(vazio, z.iso.date().optional()).parse(entrada.data) ?? hojeBr();
  if (data > hojeBr()) throw new Error("Data do desfecho no futuro");
  await db.transaction(async (tx) => {
    const [g] = await tx.select().from(gestacao).where(and(eq(gestacao.id, id), eq(gestacao.estabelecimentoId, ator.estabelecimentoId), eq(gestacao.status, "ATIVA")));
    if (!g) throw new Error("Gestação ativa não encontrada");
    if (data < g.dum) throw new Error("Desfecho antes da DUM");
    await tx.update(gestacao).set({ status: "FINALIZADA", desfecho, desfechoEm: data, localParto: localParto ?? null, intercorrenciasParto: intercorrencias, atualizadoEm: new Date() }).where(eq(gestacao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "gestacao", entidadeId: id, acao: "ALTERACAO", antes: { status: "ATIVA" }, depois: { status: "FINALIZADA", desfecho, data } });
  });
}

export async function alterarRisco(db: Db, ator: Ator, id: string, risco: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const r = z.enum(RISCOS_GESTACIONAIS).parse(risco);
  const [g] = await db.update(gestacao).set({ risco: r, atualizadoEm: new Date() })
    .where(and(eq(gestacao.id, id), eq(gestacao.estabelecimentoId, ator.estabelecimentoId), eq(gestacao.status, "ATIVA"))).returning({ id: gestacao.id });
  if (!g) throw new Error("Gestação ativa não encontrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "gestacao", entidadeId: id, acao: "ALTERACAO", depois: { risco: r } });
}

export type LinhaPreNatal = { id: string; cidadaoId: string; nome: string; dum: string; dpp: string; risco: string; semanas: number; idade: number; consultas: number; primeiroTrimestre: boolean };
const FAIXAS: [string, number, number][] = [["10-14", 10, 14], ["15-19", 15, 19], ["20-24", 20, 24], ["25-29", 25, 29], ["30-34", 30, 34], ["35 ou mais", 35, 200]];

/** Painel do pré-natal (como a tela de indicadores do SIGSS): gestantes ativas, risco, consulta no 1º trimestre, consultas e faixa etária. */
export async function painelPreNatal(db: Db, ator: Ator) {
  exigir(ator.perfil, "prontuario:ler");
  const ativas = await db.select({ g: gestacao, nome: cidadao.nome, nascimento: cidadao.nascimento }).from(gestacao).innerJoin(cidadao, eq(cidadao.id, gestacao.cidadaoId))
    .where(and(eq(gestacao.estabelecimentoId, ator.estabelecimentoId), eq(gestacao.status, "ATIVA"), isNull(gestacao.excluidoEm))).orderBy(gestacao.dpp);
  const hoje = hojeBr();
  const linhas: LinhaPreNatal[] = [];
  // uma consulta só para todas as gestantes (evita N+1): atendimentos finalizados desde a menor DUM, agrupados por paciente
  const consultasPor = new Map<string, string[]>();
  if (ativas.length) {
    const desde = ativas.reduce((m, x) => (x.g.dum < m ? x.g.dum : m), ativas[0].g.dum);
    const fuso = fusoPadrao();
    const todas = await db.select({ cidadaoId: atendimento.cidadaoId, dia: sql<string>`(${atendimento.finalizadoEm} at time zone ${fuso})::date::text` }).from(atendimento)
      .where(and(inArray(atendimento.cidadaoId, ativas.map((x) => x.g.cidadaoId)), eq(atendimento.status, "FINALIZADO"), isNull(atendimento.excluidoEm), gte(atendimento.finalizadoEm, inicioDoDiaNoFuso(desde, fuso))));
    for (const t of todas) consultasPor.set(t.cidadaoId, [...(consultasPor.get(t.cidadaoId) ?? []), t.dia]);
    // consultas de pré-natal registradas (acompanhamento por consulta) também contam; o mesmo dia não conta duas vezes
    const cidPorGestacao = new Map(ativas.map((x) => [x.g.id, x.g.cidadaoId]));
    for (const c of await db.select({ g: gestacaoConsulta.gestacaoId, dia: gestacaoConsulta.data }).from(gestacaoConsulta).where(and(inArray(gestacaoConsulta.gestacaoId, [...cidPorGestacao.keys()]), isNull(gestacaoConsulta.excluidoEm)))) {
      const cid = cidPorGestacao.get(c.g)!; consultasPor.set(cid, [...(consultasPor.get(cid) ?? []), c.dia]);
    }
  }
  for (const x of ativas) {
    const consultas = [...new Set((consultasPor.get(x.g.cidadaoId) ?? []).filter((d) => d >= x.g.dum))];
    const limite = somarDias(x.g.dum, 97); // 13 semanas e 6 dias
    const semanas = Math.floor((new Date(`${hoje}T12:00:00Z`).getTime() - new Date(`${x.g.dum}T12:00:00Z`).getTime()) / (7 * 86400000));
    const idade = Math.floor((new Date(`${hoje}T12:00:00Z`).getTime() - new Date(`${x.nascimento}T12:00:00Z`).getTime()) / (365.25 * 86400000));
    linhas.push({ id: x.g.id, cidadaoId: x.g.cidadaoId, nome: x.nome, dum: x.g.dum, dpp: x.g.dpp, risco: x.g.risco, semanas, idade, consultas: consultas.length, primeiroTrimestre: consultas.some((c) => c <= limite) });
  }
  const risco = Object.fromEntries(RISCOS_GESTACIONAIS.map((r) => [r, linhas.filter((l) => l.risco === r).length]));
  const faixas = FAIXAS.map(([rotulo, a, b]) => ({ rotulo, n: linhas.filter((l) => l.idade >= a && l.idade <= b).length }));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "gestacao", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return { ativas: linhas.length, risco, faixas, comConsulta1Tri: linhas.filter((l) => l.primeiroTrimestre).length, seisOuMais: linhas.filter((l) => l.consultas >= 6).length, linhas };
}

export async function gestacoesDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(gestacao).where(and(eq(gestacao.cidadaoId, cidadaoId), isNull(gestacao.excluidoEm))).orderBy(desc(gestacao.dum));
}

const simNao = z.preprocess((v) => (v === "S" || v === "true" || v === true ? true : v === "N" || v === "false" || v === false ? false : undefined), z.boolean().optional());
const numOpc = (min: number, max: number, msg: string) => z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : typeof v === "string" ? Number(v.replace(",", ".")) : v), z.number().min(min, msg).max(max, msg).optional());
export const consultaPreNatalSchema = z.object({
  gestacaoId: z.uuid(),
  data: z.preprocess(vazio, z.iso.date().optional()),
  edema: z.preprocess(vazio, z.coerce.number().int().min(0, "Edema: 0 a 3").max(3, "Edema: 0 a 3").optional()),
  alturaUterinaCm: numOpc(1, 60, "Altura uterina: 1 a 60 cm"),
  bcf: z.preprocess(vazio, z.coerce.number().int().min(60, "BCF: 60 a 220 bpm").max(220, "BCF: 60 a 220 bpm").optional()),
  movimentoFetal: simNao, vacinaEmDia: simNao,
  /** Risco na consulta (SIGSS: seletor da consulta). Sem informar, vale o risco da gestação; informando outro, a gestação passa a ter esse risco. */
  risco: z.preprocess(vazio, z.enum(RISCOS_GESTACIONAIS).optional()),
});

/** Registra o acompanhamento de uma consulta de pré-natal (SIGSS tb_prna_agco): edema, altura uterina, BCF, movimento fetal e vacinação em dia. Ao menos um campo; a data não pode ser futura nem anterior à DUM. */
export async function registrarConsultaPreNatal(db: Db, ator: Ator, entrada: z.input<typeof consultaPreNatalSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = consultaPreNatalSchema.parse(entrada);
  if (d.edema === undefined && d.alturaUterinaCm === undefined && d.bcf === undefined && d.movimentoFetal === undefined && d.vacinaEmDia === undefined && d.risco === undefined) throw new Error("Informe ao menos um dado da consulta");
  const [g] = await db.select().from(gestacao).where(and(eq(gestacao.id, d.gestacaoId), eq(gestacao.estabelecimentoId, ator.estabelecimentoId), eq(gestacao.status, "ATIVA"), isNull(gestacao.excluidoEm)));
  if (!g) throw new Error("Gestação ativa não encontrada nesta unidade");
  const data = d.data ?? hojeBr();
  const risco = d.risco ?? (g.risco as (typeof RISCOS_GESTACIONAIS)[number]);
  if (data > hojeBr()) throw new Error("Data da consulta no futuro");
  if (data < g.dum) throw new Error("Consulta anterior à DUM");
  return db.transaction(async (tx) => {
    const [c] = await tx.insert(gestacaoConsulta).values({ gestacaoId: g.id, estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, data, edema: d.edema ?? null,
      alturaUterinaCm: d.alturaUterinaCm === undefined ? null : d.alturaUterinaCm.toFixed(1), bcf: d.bcf ?? null, movimentoFetal: d.movimentoFetal ?? null, vacinaEmDia: d.vacinaEmDia ?? null, risco }).returning();
    if (risco !== g.risco) {
      await tx.update(gestacao).set({ risco, atualizadoEm: new Date() }).where(eq(gestacao.id, g.id));
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "gestacao", entidadeId: g.id, acao: "ALTERACAO", antes: { risco: g.risco }, depois: { risco, origem: "CONSULTA_PRE_NATAL" } });
    }
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "gestacao_consulta", entidadeId: c.id, acao: "INCLUSAO", depois: { gestacaoId: g.id, data, risco } });
    return c;
  });
}

/** Consultas de pré-natal da gestação, da mais recente para a mais antiga. */
export async function consultasPreNatal(db: Db, ator: Ator, gestacaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(gestacaoId);
  return db.select().from(gestacaoConsulta).innerJoin(gestacao, eq(gestacao.id, gestacaoConsulta.gestacaoId))
    .where(and(eq(gestacaoConsulta.gestacaoId, gestacaoId), eq(gestacao.estabelecimentoId, ator.estabelecimentoId), isNull(gestacaoConsulta.excluidoEm))).orderBy(desc(gestacaoConsulta.data), desc(gestacaoConsulta.criadoEm))
    .then((r) => r.map((x) => x.gestacao_consulta));
}
