import { and, eq, gte, isNotNull, lt } from "drizzle-orm";
import type { Db } from "@/db/client";
import { atendimento, cidadao, estabelecimento, usuario } from "@/db/schema";
import { gerarBpaConsolidado, gerarBpaIndividualizado, type CabecalhoBpa, type LinhaBpaC, type LinhaBpaI } from "@/lib/integracoes/bpa/bpai";
import { cnsValido } from "@/lib/domain/cns";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
import { cboPodeExecutar, procedimento as buscarProcedimento } from "./sigtap";

export interface ProblemaBpa { atendimentoId: string; motivo: string }
export interface ResultadoBpa { arquivo: string | null; linhas: number; problemas: ProblemaBpa[] }

const ymd = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10).replace(/-/g, ""); // data em Brasília
const idadeEm = (nasc: string, atend: string): number => {
  const [a, m, d] = [Number(nasc.slice(0, 4)), Number(nasc.slice(5, 7)), Number(nasc.slice(8, 10))];
  const [A, M, D] = [Number(atend.slice(0, 4)), Number(atend.slice(4, 6)), Number(atend.slice(6, 8))];
  return A - a - (M < m || (M === m && D < d) ? 1 : 0);
};

/** A SIGTAP é consultada uma vez por procedimento e por procedimento+CBO, não por atendimento (evita N+1). */
function sigtapEmCache(db: Db) {
  const procs = new Map<string, Awaited<ReturnType<typeof buscarProcedimento>>>();
  const cbos = new Map<string, boolean | null>();
  const procDe = async (cod: string) => { if (!procs.has(cod)) procs.set(cod, await buscarProcedimento(db, cod)); return procs.get(cod)!; };
  const cboOk = async (cod: string, cbo: string) => { const k = `${cod}|${cbo}`; if (!cbos.has(k)) cbos.set(k, await cboPodeExecutar(db, cod, cbo)); return cbos.get(k)!; };
  return { procDe, cboOk };
}

/**
 * Gera o BPA-I da competência (AAAAMM) a partir dos atendimentos FINALIZADOS com procedimento SIGTAP.
 * Linha inválida NÃO entra no arquivo: vira um "problema" explícito para correção.
 * Não validado: faixa etária do procedimento e exigência de CNS por procedimento (a tabela traz, ainda não aplicada).
 */
export async function gerarBpaCompetencia(db: Db, ator: Ator, competencia: string, cab: CabecalhoBpa): Promise<ResultadoBpa> {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência deve ser AAAAMM");
  const ini = new Date(`${competencia.slice(0, 4)}-${competencia.slice(4)}-01T00:00:00-03:00`);
  const fim = new Date(ini.getFullYear(), ini.getMonth() + 1, 1);
  const fimBr = new Date(`${fim.getFullYear()}-${String(fim.getMonth() + 1).padStart(2, "0")}-01T00:00:00-03:00`);
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const rows = await db.select({ a: atendimento, c: cidadao, p: usuario }).from(atendimento)
    .innerJoin(cidadao, eq(cidadao.id, atendimento.cidadaoId)).innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), eq(atendimento.status, "FINALIZADO"), isNotNull(atendimento.procedimento),
      gte(atendimento.finalizadoEm, ini), lt(atendimento.finalizadoEm, fimBr)))
    .orderBy(atendimento.finalizadoEm);

  const linhas: LinhaBpaI[] = [];
  const problemas: ProblemaBpa[] = [];
  const falha = (id: string, motivo: string) => problemas.push({ atendimentoId: id, motivo });
  const { procDe, cboOk } = sigtapEmCache(db);
  for (const { a, c, p } of rows) {
    const proc = await procDe(a.procedimento!);
    if (!proc) { falha(a.id, `procedimento ${a.procedimento} não existe na SIGTAP carregada`); continue; }
    if (!/^\d{7}$/.test(est.cnes)) { falha(a.id, "CNES do estabelecimento inválido"); continue; }
    if (!p.cns || !cnsValido(p.cns)) { falha(a.id, "profissional sem CNS válido"); continue; }
    if (!p.cbo) { falha(a.id, "profissional sem CBO"); continue; }
    if (c.sexo !== "M" && c.sexo !== "F") { falha(a.id, "sexo do paciente deve ser M ou F no BPA-I"); continue; }
    if (proc.sexo !== "I" && proc.sexo !== c.sexo) { falha(a.id, `procedimento restrito ao sexo ${proc.sexo}`); continue; }
    if (!c.cns && !c.cpf) { falha(a.id, "paciente sem CNS nem CPF"); continue; }
    if ((await cboOk(a.procedimento!, p.cbo)) === false) { falha(a.id, `CBO ${p.cbo} não executa o procedimento ${a.procedimento}`); continue; }
    const data = ymd(a.finalizadoEm!);
    const idade = idadeEm(c.nascimento, data);
    if (idade < 0 || idade > 130) { falha(a.id, "idade fora de 0–130"); continue; }
    linhas.push({
      cnes: est.cnes, competencia, cnsProfissional: p.cns, cbo: p.cbo, dataAtendimento: data, procedimento: a.procedimento!,
      cnsPaciente: c.cns ?? undefined, cpfPaciente: c.cns ? undefined : (c.cpf ?? undefined), sexo: c.sexo, cid: a.cid10?.replace(".", "") ?? undefined, idade, quantidade: 1,
      nomePaciente: c.nome.slice(0, 30).trimEnd(), nascimento: c.nascimento.replace(/-/g, ""), ine: undefined,
    });
  }
  return { arquivo: linhas.length ? gerarBpaIndividualizado({ ...cab, competencia }, linhas) : null, linhas: linhas.length, problemas };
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

/**
 * BPA-C da competência: agrega atendimentos FINALIZADOS por CBO × procedimento × idade.
 * Não valida exigência de BPA-I por procedimento (a SIGTAP traz o instrumento de registro; ainda não aplicado).
 */
export async function gerarBpaConsolidadoCompetencia(db: Db, ator: Ator, competencia: string, cab: CabecalhoBpa): Promise<ResultadoBpa> {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência deve ser AAAAMM");
  const ano = Number(competencia.slice(0, 4)), m = Number(competencia.slice(4));
  const br = (a: number, mm: number) => new Date(`${a + (mm > 12 ? 1 : 0)}-${String(mm > 12 ? 1 : mm).padStart(2, "0")}-01T00:00:00-03:00`);
  const ini = br(ano, m), fim = br(ano, m + 1);
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const rows = await db.select({ a: atendimento, c: cidadao, p: usuario }).from(atendimento)
    .innerJoin(cidadao, eq(cidadao.id, atendimento.cidadaoId)).innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), eq(atendimento.status, "FINALIZADO"), isNotNull(atendimento.procedimento),
      gte(atendimento.finalizadoEm, ini), lt(atendimento.finalizadoEm, fim)));
  const grupos = new Map<string, LinhaBpaC>();
  const problemas: ProblemaBpa[] = [];
  const { procDe, cboOk } = sigtapEmCache(db);
  for (const { a, c, p } of rows) {
    const falha = (motivo: string) => problemas.push({ atendimentoId: a.id, motivo });
    if (!/^\d{7}$/.test(est.cnes)) { falha("CNES do estabelecimento inválido"); continue; }
    if (!p.cbo) { falha("profissional sem CBO"); continue; }
    if (!(await procDe(a.procedimento!))) { falha(`procedimento ${a.procedimento} não existe na SIGTAP carregada`); continue; }
    if ((await cboOk(a.procedimento!, p.cbo)) === false) { falha(`CBO ${p.cbo} não executa o procedimento ${a.procedimento}`); continue; }
    const idade = idadeEm(c.nascimento, ymd(a.finalizadoEm!));
    if (idade < 0 || idade > 130) { falha("idade fora de 0–130"); continue; }
    const k = `${p.cbo}|${a.procedimento}|${idade}`;
    const g = grupos.get(k);
    if (g) g.quantidade += 1;
    else grupos.set(k, { cnes: est.cnes, competencia, cbo: p.cbo, procedimento: a.procedimento!, idade, quantidade: 1 });
  }
  const linhas = [...grupos.values()].sort((x, y) => (x.cbo + x.procedimento + String(x.idade).padStart(3, "0")).localeCompare(y.cbo + y.procedimento + String(y.idade).padStart(3, "0")));
  return { arquivo: linhas.length ? gerarBpaConsolidado({ ...cab, competencia }, linhas) : null, linhas: linhas.length, problemas };
}
