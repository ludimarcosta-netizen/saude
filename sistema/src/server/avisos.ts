import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { cidadao, exameLab, listaEspera, producaoAmbulatorial, triagem, vacinacao } from "@/db/schema";
import { TIPOS_BLOQUEIO, type Ator, type TipoBloqueio } from "./cidadao";
import { exigir } from "./rbac";

/** Procedimentos SIGTAP do rastreamento do câncer de colo do útero: coleta e exame citopatológico cérvico-vaginal. */
export const PROCEDIMENTOS_CITOPATOLOGICO = ["0201020033", "0203010019", "0203010086"] as const;
export type Aviso = { tipo: "LISTA_ESPERA" | "VACINA" | "CITOPATOLOGICO" | "MEDIDAS" | "BLOQUEIO" | "ALERGIA"; gravidade: "ALERTA" | "INFO"; texto: string };

const br = (d: string) => d.split("-").reverse().join("/");
const dia = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10);
const anos = (nascimento: string, ref: string) => { const n = new Date(`${nascimento}T12:00:00Z`), r = new Date(`${ref}T12:00:00Z`); let a = r.getUTCFullYear() - n.getUTCFullYear(); if (r.getUTCMonth() < n.getUTCMonth() || (r.getUTCMonth() === n.getUTCMonth() && r.getUTCDate() < n.getUTCDate())) a--; return a; };

/**
 * Avisos exibidos ao escolher ou abrir o paciente (SIGSS: avisos de lista de espera, vacina, citopatológico e histórico antropométrico):
 * aguarda na lista de espera; dose de vacina aprazada e vencida; mulher de 25 a 64 anos sem citopatológico registrado em 3 anos; sem peso e altura registrados há mais de 1 ano.
 * Só o que este sistema registrou: um paciente sem histórico importado pode receber aviso de "sem registro". É consulta derivada de dados já auditados; não grava log por abertura de tela.
 */
export async function avisosDoPaciente(db: Db, ator: Ator, cidadaoId: string, hojeIso?: string): Promise<Aviso[]> {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(cidadaoId);
  const hoje = hojeIso ?? dia(new Date());
  const [c] = await db.select({ nascimento: cidadao.nascimento, sexo: cidadao.sexo, bloqueioTipo: cidadao.bloqueioTipo, bloqueioObs: cidadao.bloqueioObs, alM: cidadao.alergiaMedicamentos, alA: cidadao.alergiaAlimentos, alO: cidadao.alergiaOutros }).from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c) throw new Error("Paciente não encontrado");
  const avisos: Aviso[] = [];
  if (c.bloqueioTipo) avisos.push({ tipo: "BLOQUEIO", gravidade: "ALERTA", texto: `Cadastro bloqueado (${TIPOS_BLOQUEIO[c.bloqueioTipo as TipoBloqueio] ?? c.bloqueioTipo}): ${c.bloqueioObs ?? "sem observação"}` });
  if (c.alM) avisos.push({ tipo: "ALERGIA", gravidade: "ALERTA", texto: `Alergia a medicamentos: ${c.alM}` });
  if (c.alA) avisos.push({ tipo: "ALERGIA", gravidade: "ALERTA", texto: `Alergia a alimentos: ${c.alA}` });
  if (c.alO) avisos.push({ tipo: "ALERGIA", gravidade: "ALERTA", texto: `Outras alergias: ${c.alO}` });

  const espera = await db.select({ tipo: listaEspera.tipo, cboNome: listaEspera.cboNome, procedimento: listaEspera.procedimento, criadoEm: listaEspera.criadoEm, protocolo: listaEspera.protocolo })
    .from(listaEspera).where(and(eq(listaEspera.cidadaoId, cidadaoId), eq(listaEspera.situacao, "ESP"), isNull(listaEspera.excluidoEm))).orderBy(listaEspera.criadoEm).limit(5);
  for (const e of espera) avisos.push({ tipo: "LISTA_ESPERA", gravidade: "INFO", texto: `Aguarda na lista de espera (${e.tipo === "EXA" ? "exame" : e.tipo === "APA" ? "alta complexidade" : "encaminhamento"}${e.cboNome || e.procedimento ? `: ${e.cboNome ?? e.procedimento}` : ""}) desde ${br(dia(e.criadoEm))}, protocolo ${e.protocolo}` });

  const doses = await db.select({ imunobiologico: vacinacao.imunobiologico, proximaDose: vacinacao.proximaDose, aplicadaEm: vacinacao.aplicadaEm }).from(vacinacao)
    .where(and(eq(vacinacao.cidadaoId, cidadaoId), isNull(vacinacao.excluidoEm), isNotNull(vacinacao.proximaDose), lt(vacinacao.proximaDose, hoje),
      sql`not exists (select 1 from vacinacao v2 where v2.cidadao_id = ${vacinacao.cidadaoId} and v2.imunobiologico = ${vacinacao.imunobiologico} and v2.excluido_em is null and v2.aplicada_em > ${vacinacao.aplicadaEm})`)).orderBy(vacinacao.proximaDose).limit(5);
  for (const d of doses) avisos.push({ tipo: "VACINA", gravidade: "ALERTA", texto: `Dose de vacina atrasada: imunobiológico ${d.imunobiologico}, prevista para ${br(d.proximaDose!)}` });

  const idade = anos(c.nascimento, hoje);
  if (c.sexo === "F" && idade >= 25 && idade <= 64) {
    const corte = new Date(`${hoje}T12:00:00Z`); corte.setUTCFullYear(corte.getUTCFullYear() - 3);
    const limite = corte.toISOString().slice(0, 10);
    const [p] = await db.select({ n: sql<number>`count(*)::int` }).from(producaoAmbulatorial).where(and(eq(producaoAmbulatorial.cidadaoId, cidadaoId), isNull(producaoAmbulatorial.excluidoEm), inArray(producaoAmbulatorial.procedimento, [...PROCEDIMENTOS_CITOPATOLOGICO]), gte(producaoAmbulatorial.data, limite)));
    const [x] = await db.select({ n: sql<number>`count(*)::int` }).from(exameLab).where(and(eq(exameLab.cidadaoId, cidadaoId), isNull(exameLab.excluidoEm), inArray(exameLab.procedimento, [...PROCEDIMENTOS_CITOPATOLOGICO]), sql`${exameLab.status} <> 'CANCELADO'`, gte(exameLab.criadoEm, new Date(`${limite}T00:00:00-03:00`))));
    if (p.n + x.n === 0) avisos.push({ tipo: "CITOPATOLOGICO", gravidade: "ALERTA", texto: `Sem exame citopatológico registrado nos últimos 3 anos (${idade} anos): considere o rastreamento do colo do útero` });
  }

  const corteM = new Date(`${hoje}T12:00:00Z`); corteM.setUTCFullYear(corteM.getUTCFullYear() - 1);
  const [m] = await db.select({ em: triagem.medidaEm }).from(triagem).where(and(eq(triagem.cidadaoId, cidadaoId), isNull(triagem.excluidoEm), isNotNull(triagem.pesoKg), isNotNull(triagem.alturaCm))).orderBy(desc(triagem.medidaEm)).limit(1);
  if (!m) avisos.push({ tipo: "MEDIDAS", gravidade: "INFO", texto: "Nenhum peso e altura registrados" });
  else if (dia(m.em) < corteM.toISOString().slice(0, 10)) avisos.push({ tipo: "MEDIDAS", gravidade: "INFO", texto: `Últimas medidas (peso e altura) de ${br(dia(m.em))}: há mais de 1 ano` });
  return avisos;
}

/** Só o alerta de bloqueio do cadastro (dado de cadastro, não clínico): vale para a recepção, que não lê o prontuário. */
export async function avisoDeBloqueio(db: Db, ator: Ator, cidadaoId: string): Promise<Aviso | null> {
  exigir(ator.perfil, "cidadao:ler");
  z.uuid().parse(cidadaoId);
  const [c] = await db.select({ t: cidadao.bloqueioTipo, o: cidadao.bloqueioObs }).from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.t) return null;
  return { tipo: "BLOQUEIO", gravidade: "ALERTA", texto: `Cadastro bloqueado (${TIPOS_BLOQUEIO[c.t as TipoBloqueio] ?? c.t}): ${c.o ?? "sem observação"}` };
}
