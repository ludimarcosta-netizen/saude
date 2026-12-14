import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { auditLog, cidadao, envioIntegracao, estabelecimento, producaoAmbulatorial } from "@/db/schema";
import { gerarBpaConsolidado, gerarBpaIndividualizado, type CabecalhoBpa, type LinhaBpaC, type LinhaBpaI } from "@/lib/integracoes/bpa/bpai";
import { cnsValido } from "@/lib/domain/cns";
import type { Ator } from "./cidadao";
import { idadeEmMeses, instrumentoDe, type Instrumento } from "./producao";
import { exigir } from "./rbac";
import { cboPodeExecutar, procedimento as buscarProcedimento } from "./sigtap";

export interface ProblemaBpa { producaoId: string; cidadaoId: string | null; referencia: string; motivo: string }
export interface ResumoProducao { total: number; bpaC: number; bpaI: number; fora: Record<"APS" | "OUTRO" | "LOCAL", number>; problemas: number }
export interface ResultadoBpa { arquivo: string | null; linhas: number; problemas: ProblemaBpa[]; resumo: ResumoProducao }

const RACA_BPA: Record<number, string> = { 1: "01", 2: "02", 3: "03", 4: "04", 5: "05" };
const eUrgencia = (nome: string) => /URG[EÊ]NCIA/i.test(nome);

/** A SIGTAP é consultada uma vez por procedimento e por procedimento+CBO, não por linha (evita N+1). */
function sigtapEmCache(db: Db) {
  const procs = new Map<string, Awaited<ReturnType<typeof buscarProcedimento>>>();
  const cbos = new Map<string, boolean | null>();
  const procDe = async (cod: string) => { if (!procs.has(cod)) procs.set(cod, await buscarProcedimento(db, cod)); return procs.get(cod)!; };
  const cboOk = async (cod: string, cbo: string) => { const k = `${cod}|${cbo}`; if (!cbos.has(k)) cbos.set(k, await cboPodeExecutar(db, cod, cbo)); return cbos.get(k)!; };
  return { procDe, cboOk };
}

type Linha = typeof producaoAmbulatorial.$inferSelect;
type Paciente = typeof cidadao.$inferSelect;
type Avaliacao = { fora: "APS" | "OUTRO" | "LOCAL" } | { motivo: string } | { c: LinhaBpaC } | { i: LinhaBpaI };
interface Contexto { est: { cnes: string }; competencia: string; procDe: ReturnType<typeof sigtapEmCache>["procDe"]; cboOk: ReturnType<typeof sigtapEmCache>["cboOk"] }

/** A única regra de validação da produção: usada ao gerar o BPA e também ao finalizar o atendimento (o operador vê a pendência na hora). */
async function avaliar(x: Contexto, p: Linha, c: Paciente | null): Promise<Avaliacao> {
  const proc = await x.procDe(p.procedimento);
  const alvo: Instrumento = instrumentoDe(p.procedimento, proc);
  if (alvo === "APS" || alvo === "OUTRO" || alvo === "LOCAL") return { fora: alvo };
  if (alvo === "DESCONHECIDO" || !proc) return { motivo: `procedimento ${p.procedimento} não existe na SIGTAP carregada` };
  if (!/^\d{7}$/.test(x.est.cnes)) return { motivo: "CNES do estabelecimento inválido" };
  if (!p.cbo) return { motivo: "profissional sem CBO" };
  if (!/^\d{6}$/.test(p.cbo)) return { motivo: `CBO inválido (${p.cbo}): corrija o cadastro do profissional` };
  if ((await x.cboOk(p.procedimento, p.cbo)) === false) return { motivo: `CBO ${p.cbo} não executa o procedimento ${p.procedimento}` };
  if (p.quantidade > proc.qtMaxima) return { motivo: `quantidade ${p.quantidade} acima do máximo ${proc.qtMaxima} do procedimento` };
  // SIGTAP: idade mínima e máxima 9999 = "não se aplica" (procedimento sem paciente, ex.: ação coletiva); aí o BPA-C leva idade 0.
  const semIdade = proc.idadeMinMeses === 9999 && proc.idadeMaxMeses === 9999;
  let idade = 0;
  if (!(semIdade && alvo === "BPA-C")) {
    if (!c) return { motivo: "sem paciente identificado (a idade é obrigatória no BPA)" };
    const meses = idadeEmMeses(c.nascimento, p.data);
    if (meses < 0) return { motivo: "data do procedimento anterior ao nascimento" };
    const min = proc.idadeMinMeses === 9999 ? 0 : proc.idadeMinMeses, max = proc.idadeMaxMeses === 9999 ? Infinity : proc.idadeMaxMeses;
    if (meses < min || meses > max) return { motivo: `idade de ${Math.floor(meses / 12)} anos fora da faixa permitida pelo procedimento` };
    idade = Math.floor(meses / 12);
    if (idade > 130) return { motivo: "idade acima de 130 anos" };
    if (proc.sexo !== "I" && c.sexo !== proc.sexo) return { motivo: `procedimento restrito ao sexo ${proc.sexo}` };
  }
  if (alvo === "BPA-C") return { c: { cnes: x.est.cnes, competencia: x.competencia, cbo: p.cbo, procedimento: p.procedimento, idade, quantidade: p.quantidade } };
  // BPA-I: identifica paciente e profissional
  if (!p.cnsProfissional || !cnsValido(p.cnsProfissional)) return { motivo: "profissional sem CNS válido" };
  if (!c) return { motivo: "sem paciente identificado (BPA-I exige o paciente)" };
  if (c.sexo !== "M" && c.sexo !== "F") return { motivo: "sexo do paciente deve ser M ou F no BPA-I" };
  if (!c.cns && !c.cpf) return { motivo: "paciente sem CNS nem CPF" };
  if (c.racaCor === 5 && !c.etnia) return { motivo: "paciente indígena sem etnia cadastrada (obrigatória no BPA-I)" };
  return { i: {
    cnes: x.est.cnes, competencia: x.competencia, cnsProfissional: p.cnsProfissional, cbo: p.cbo, dataAtendimento: p.data.replace(/-/g, ""), procedimento: p.procedimento,
    cnsPaciente: c.cns ?? undefined, cpfPaciente: c.cns ? undefined : (c.cpf ?? undefined), sexo: c.sexo, ibgeResidencia: c.municipioIbge?.slice(0, 6) || undefined,
    cid: p.cid10?.replace(".", "") || undefined, idade, quantidade: p.quantidade, caraterAtendimento: eUrgencia(proc.nome) ? "02" : "01",
    nomePaciente: c.nome.slice(0, 30).trimEnd(), nascimento: c.nascimento.replace(/-/g, ""), raca: c.racaCor ? RACA_BPA[c.racaCor] : "99", etnia: c.racaCor === 5 ? c.etnia ?? undefined : undefined,
    nacionalidade: c.nacionalidade === 1 || c.nacionalidade === 2 ? "010" : undefined,
    cep: c.cep ?? undefined, endereco: c.logradouro ?? undefined, complemento: c.complemento ?? undefined, numero: c.numero ?? undefined, bairro: c.bairro ?? undefined,
    telefone: c.telefone ?? undefined, email: c.email ?? undefined, ine: undefined,
  } };
}

interface Preparado { competencia: string; c: LinhaBpaC[]; i: LinhaBpaI[]; problemas: ProblemaBpa[]; resumo: ResumoProducao }

/**
 * Classifica a produção da competência (de apresentação) do estabelecimento e monta as linhas do BPA-C e do BPA-I.
 * Cada linha vai para UM instrumento (SIGTAP). Linha com defeito NÃO entra no arquivo: vira problema explícito.
 * PAB (financiamento 01), AIH/APAC/RAAS e códigos locais ficam fora do BPA e só são contados.
 */
async function preparar(db: Db, ator: Ator, competencia: string): Promise<Preparado> {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência deve ser AAAAMM");
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const rows = await db.select({ p: producaoAmbulatorial, c: cidadao }).from(producaoAmbulatorial)
    .leftJoin(cidadao, eq(cidadao.id, producaoAmbulatorial.cidadaoId))
    .where(and(eq(producaoAmbulatorial.estabelecimentoId, ator.estabelecimentoId), eq(producaoAmbulatorial.competenciaApresentacao, competencia), isNull(producaoAmbulatorial.excluidoEm)))
    .orderBy(producaoAmbulatorial.data, producaoAmbulatorial.criadoEm);
  const problemas: ProblemaBpa[] = [];
  const resumo: ResumoProducao = { total: rows.length, bpaC: 0, bpaI: 0, fora: { APS: 0, OUTRO: 0, LOCAL: 0 }, problemas: 0 };
  const grupos = new Map<string, LinhaBpaC>();
  const linhasI: LinhaBpaI[] = [];
  const ctx: Contexto = { est, competencia, ...sigtapEmCache(db) };
  for (const { p, c } of rows) {
    const r = await avaliar(ctx, p, c);
    if ("fora" in r) resumo.fora[r.fora] += p.quantidade;
    else if ("motivo" in r) problemas.push({ producaoId: p.id, cidadaoId: p.cidadaoId ?? null, referencia: p.chave, motivo: r.motivo });
    else if ("i" in r) linhasI.push(r.i);
    else {
      const k = `${r.c.cbo}|${r.c.procedimento}|${r.c.idade}`;
      const g = grupos.get(k);
      if (g) g.quantidade += r.c.quantidade; else grupos.set(k, r.c);
    }
  }
  const c = [...grupos.values()].sort((x, y) => (x.cbo + x.procedimento + String(x.idade).padStart(3, "0")).localeCompare(y.cbo + y.procedimento + String(y.idade).padStart(3, "0")));
  resumo.bpaC = c.reduce((a, l) => a + l.quantidade, 0);
  resumo.bpaI = linhasI.reduce((a, l) => a + l.quantidade, 0);
  resumo.problemas = problemas.length;
  return { competencia, c, i: linhasI, problemas, resumo };
}

/** Motivo pelo qual a produção gerada por um fato (chave) NÃO será faturada, ou null se está tudo certo (ou se não é faturável no SIA). Usado no ponto de atendimento. */
export async function pendenciaDaProducao(db: Db, chave: string): Promise<string | null> {
  const [x] = await db.select({ p: producaoAmbulatorial, c: cidadao, e: estabelecimento }).from(producaoAmbulatorial)
    .leftJoin(cidadao, eq(cidadao.id, producaoAmbulatorial.cidadaoId)).innerJoin(estabelecimento, eq(estabelecimento.id, producaoAmbulatorial.estabelecimentoId))
    .where(eq(producaoAmbulatorial.chave, chave));
  if (!x) return null;
  const r = await avaliar({ est: x.e, competencia: x.p.competenciaApresentacao, ...sigtapEmCache(db) }, x.p, x.c);
  return "motivo" in r ? r.motivo : null;
}

/** BPA-I da competência de apresentação (procedimentos que a SIGTAP só aceita individualizados, com paciente e profissional identificados). */
export async function gerarBpaCompetencia(db: Db, ator: Ator, competencia: string, cab: CabecalhoBpa): Promise<ResultadoBpa> {
  const r = await preparar(db, ator, competencia);
  return { arquivo: r.i.length ? gerarBpaIndividualizado({ ...cab, competencia }, r.i) : null, linhas: r.i.length, problemas: r.problemas, resumo: r.resumo };
}

/** BPA-C da competência de apresentação: agrega por CBO × procedimento × idade. Nunca repete o que foi para o BPA-I. */
export async function gerarBpaConsolidadoCompetencia(db: Db, ator: Ator, competencia: string, cab: CabecalhoBpa): Promise<ResultadoBpa> {
  const r = await preparar(db, ator, competencia);
  return { arquivo: r.c.length ? gerarBpaConsolidado({ ...cab, competencia }, r.c) : null, linhas: r.c.length, problemas: r.problemas, resumo: r.resumo };
}

/** Resumo para a tela: quanto vai em cada instrumento, quanto fica fora e por quê, e os problemas a corrigir. */
export async function resumirProducao(db: Db, ator: Ator, competencia: string): Promise<Pick<ResultadoBpa, "problemas" | "resumo"> & { linhasC: number; linhasI: number }> {
  const r = await preparar(db, ator, competencia);
  return { problemas: r.problemas, resumo: r.resumo, linhasC: r.c.length, linhasI: r.i.length };
}

/** Cabeçalho a partir do ambiente (cadastro do órgão responsável). */
export function cabecalhoDoAmbiente(env: Record<string, string | undefined> = process.env): CabecalhoBpa {
  const cgc = env.BPA_CGC_CPF;
  if (!cgc) throw new Error("Defina BPA_CGC_CPF (CNPJ do órgão responsável) no ambiente");
  return {
    competencia: "", orgaoResponsavel: env.BPA_ORGAO_RESPONSAVEL ?? "Secretaria Municipal de Saude", sigla: env.BPA_SIGLA ?? "SMS", cgcCpf: cgc,
    orgaoDestino: env.BPA_ORGAO_DESTINO ?? "Secretaria Estadual de Saude", destinoIndicador: env.BPA_DESTINO === "M" ? "M" : "E", versao: "0.1.0",
  };
}

const refFechamento = (competencia: string, estabelecimentoId: string) => `FECHAMENTO:${competencia}:${estabelecimentoId}`;

export async function competenciaBpaFechada(db: Db, ator: Ator, competencia: string) {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência deve ser AAAAMM");
  const [row] = await db
    .select()
    .from(envioIntegracao)
    .where(and(eq(envioIntegracao.sistema, "BPA"), eq(envioIntegracao.referencia, refFechamento(competencia, ator.estabelecimentoId))))
    .orderBy(desc(envioIntegracao.criadoEm))
    .limit(1);
  return row ?? null;
}

export async function fecharCompetenciaBpa(db: Db, ator: Ator, competencia: string) {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência deve ser AAAAMM");
  const ref = refFechamento(competencia, ator.estabelecimentoId);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from estabelecimento where id = ${ator.estabelecimentoId} for update`);
    const [ja] = await tx
      .select({ id: envioIntegracao.id })
      .from(envioIntegracao)
      .where(and(eq(envioIntegracao.sistema, "BPA"), eq(envioIntegracao.referencia, ref)))
      .limit(1);
    if (ja) throw new Error("Esta competência já foi fechada para esta unidade");

    const [{ linhasFechadas }] = await tx
      .select({ linhasFechadas: sql<number>`count(*)::int` })
      .from(producaoAmbulatorial)
      .where(
        and(
          eq(producaoAmbulatorial.estabelecimentoId, ator.estabelecimentoId),
          eq(producaoAmbulatorial.competenciaApresentacao, competencia),
          isNull(producaoAmbulatorial.loteId),
          isNull(producaoAmbulatorial.excluidoEm),
        ),
      );

    const [env] = await tx
      .insert(envioIntegracao)
      .values({
        sistema: "BPA",
        modo: process.env.INTEGRACOES_MODO || "mock",
        referencia: ref,
        status: "ENVIADO",
        payload: { competencia, linhasFechadas },
      })
      .returning();

    await tx
      .update(producaoAmbulatorial)
      .set({ loteId: env.id, atualizadoEm: new Date() })
      .where(
        and(
          eq(producaoAmbulatorial.estabelecimentoId, ator.estabelecimentoId),
          eq(producaoAmbulatorial.competenciaApresentacao, competencia),
          isNull(producaoAmbulatorial.loteId),
          isNull(producaoAmbulatorial.excluidoEm),
        ),
      );

    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "competencia_bpa",
      entidadeId: env.id,
      acao: "INCLUSAO",
      depois: { competencia, linhasFechadas },
    });
    return { id: env.id, competencia, linhasFechadas, criadoEm: env.criadoEm };
  });
}

