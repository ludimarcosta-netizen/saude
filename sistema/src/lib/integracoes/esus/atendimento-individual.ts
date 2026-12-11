import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Atendimento Individual (LEDI APS 8.7.5, ficha_atendimento_individual.thrift).
// Subconjunto implementado: identificação, turno/tipo/local, horários e problemas/condições (CID-10 / CIAP).
// Medições (vitais), medicamentos, exames e encaminhamentos exigem tipos adicionais (double, structs) e ainda não são enviados.
export const ESQ_LOTACAO_SIMPLES: Esquema = {
  profissionalCNS: { id: 1, t: "string" }, cboCodigo_2002: { id: 2, t: "string" }, cnes: { id: 3, t: "string" }, ine: { id: 4, t: "string" },
};
export const ESQ_VARIAS_LOTACOES: Esquema = {
  lotacaoFormPrincipal: { id: 6, t: "struct", s: ESQ_LOTACAO_SIMPLES },
  lotacaoFormAtendimentoCompartilhado: { id: 7, t: "struct", s: ESQ_LOTACAO_SIMPLES },
  dataAtendimento: { id: 8, t: "i64" }, codigoIbgeMunicipio: { id: 9, t: "string" },
};
export const ESQ_PROBLEMA_CONDICAO: Esquema = {
  uuidProblema: { id: 1, t: "string" }, uuidEvolucaoProblema: { id: 2, t: "string" }, coSequencialEvolucao: { id: 3, t: "i64" },
  ciap: { id: 4, t: "string" }, cid10: { id: 5, t: "string" }, situacao: { id: 6, t: "i64" }, dataInicioProblema: { id: 7, t: "i64" },
  dataFimProblema: { id: 8, t: "i64" }, isAvaliado: { id: 9, t: "bool" },
};
export const ESQ_MEDICOES: Esquema = {
  pressaoArterialSistolica: { id: 3, t: "i32" }, pressaoArterialDiastolica: { id: 4, t: "i32" }, frequenciaRespiratoria: { id: 5, t: "i32" }, frequenciaCardiaca: { id: 6, t: "i32" },
  temperatura: { id: 7, t: "double" }, saturacaoO2: { id: 8, t: "i32" }, glicemiaCapilar: { id: 9, t: "i32" }, tipoGlicemiaCapilar: { id: 10, t: "i64" },
  peso: { id: 11, t: "double" }, altura: { id: 12, t: "double" }, perimetroCefalico: { id: 13, t: "double" },
};
export interface Medicoes {
  pressaoArterialSistolica?: number; pressaoArterialDiastolica?: number; frequenciaRespiratoria?: number; frequenciaCardiaca?: number; temperatura?: number;
  saturacaoO2?: number; glicemiaCapilar?: number; tipoGlicemiaCapilar?: number; peso?: number; altura?: number; perimetroCefalico?: number;
}
export const ESQ_ATENDIMENTO_INDIVIDUAL_CHILD: Esquema = {
  numeroProntuario: { id: 1, t: "string" }, cns: { id: 2, t: "string" }, dataNascimento: { id: 3, t: "i64" }, localDeAtendimento: { id: 4, t: "i64" },
  sexo: { id: 5, t: "i64" }, turno: { id: 6, t: "i64" }, tipoAtendimento: { id: 7, t: "i64" },
  dataHoraInicialAtendimento: { id: 28, t: "i64" }, dataHoraFinalAtendimento: { id: 29, t: "i64" }, cpfCidadao: { id: 30, t: "string" },
  condutas: { id: 22, t: "list", e: "i64" }, medicoes: { id: 39, t: "struct", s: ESQ_MEDICOES },
  problemasCondicoes: { id: 40, t: "list", e: { s: ESQ_PROBLEMA_CONDICAO } },
  stCidadaoNaoPossuiCpf: { id: 47, t: "bool" }, justificativaCidadaoNaoPossuiCpf: { id: 48, t: "i64" },
};
export const ESQ_ATENDIMENTO_INDIVIDUAL_MASTER: Esquema = {
  headerTransport: { id: 1, t: "struct", s: ESQ_VARIAS_LOTACOES },
  atendimentosIndividuais: { id: 2, t: "list", e: { s: ESQ_ATENDIMENTO_INDIVIDUAL_CHILD } },
  uuidFicha: { id: 3, t: "string" }, tpCdsOrigem: { id: 4, t: "i32" },
};
void ESQ_LOTACAO;

export interface AtendimentoIndividualChild {
  numeroProntuario?: string; cns?: string; cpfCidadao?: string; dataNascimento: number; localDeAtendimento: number; sexo: number; turno: number; tipoAtendimento: number;
  dataHoraInicialAtendimento: number; dataHoraFinalAtendimento: number;
  condutas?: number[]; medicoes?: Medicoes;
  problemasCondicoes?: { uuidProblema?: string; uuidEvolucaoProblema?: string; coSequencialEvolucao?: number; cid10?: string; ciap?: string; situacao?: number; isAvaliado?: boolean }[];
  stCidadaoNaoPossuiCpf?: boolean; justificativaCidadaoNaoPossuiCpf?: number;
}
export interface FichaAtendimentoIndividual {
  uuidFicha: string; tpCdsOrigem: number;
  headerTransport: { lotacaoFormPrincipal: { profissionalCNS: string; cboCodigo_2002: string; cnes: string; ine?: string }; dataAtendimento: number; codigoIbgeMunicipio: string };
  atendimentosIndividuais: AtendimentoIndividualChild[];
}

const ANO_MS = 365.25 * 24 * 3600 * 1000;
const CID = /^[A-Z]\d{2}\d?$/; // sem ponto (ex.: K358)

/** Valida a ficha contra as regras documentadas e as verificáveis localmente (não substitui a validação do PEC). */
export function validarFichaAtendimentoIndividual(f: FichaAtendimentoIndividual, agora = Date.now()): string[] {
  const e: string[] = [];
  const h = f.headerTransport, l = h.lotacaoFormPrincipal;
  if (f.uuidFicha.length < 36 || f.uuidFicha.length > 44) e.push("uuidFicha deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(l.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(l.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(l.cnes)) e.push("cnes deve ter 7 dígitos");
  if (l.ine !== undefined && !/^\d{10}$/.test(l.ine)) e.push("ine deve ter 10 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (f.atendimentosIndividuais.length < 1 || f.atendimentosIndividuais.length > 99) e.push("atendimentosIndividuais deve ter 1–99 itens");
  f.atendimentosIndividuais.forEach((a, i) => {
    const p = `atendimentosIndividuais[${i}]`;
    if (a.cns && a.cpfCidadao) e.push(`${p}: informe CNS ou CPF, não ambos`);
    if (!a.cns && !a.cpfCidadao) e.push(`${p}: informe CNS ou CPF`);
    if (a.cpfCidadao && !cpfValido(a.cpfCidadao)) e.push(`${p}: CPF inválido`);
    if (a.cns && !cnsValido(a.cns)) e.push(`${p}: CNS inválido`);
    if (a.dataNascimento > h.dataAtendimento) e.push(`${p}: nascimento após o atendimento`);
    if (h.dataAtendimento - a.dataNascimento > 130 * ANO_MS) e.push(`${p}: nascimento > 130 anos antes do atendimento`);
    if (a.localDeAtendimento < 1 || a.localDeAtendimento > 10) e.push(`${p}: localDeAtendimento deve ser 1–10`);
    if (![1, 2, 3].includes(a.turno)) e.push(`${p}: turno deve ser 1 (manhã), 2 (tarde) ou 3 (noite)`);
    if (![1, 2, 4, 5, 6].includes(a.tipoAtendimento)) e.push(`${p}: tipoAtendimento deve ser 1, 2, 4, 5 ou 6`);
    if (a.dataHoraInicialAtendimento < h.dataAtendimento) e.push(`${p}: início antes de dataAtendimento`);
    if (a.dataHoraInicialAtendimento > a.dataHoraFinalAtendimento || a.dataHoraFinalAtendimento > agora) e.push(`${p}: horários inconsistentes`);
    (a.problemasCondicoes ?? []).forEach((pc, j) => {
      if (pc.cid10 && !CID.test(pc.cid10.toUpperCase().replace(".", ""))) e.push(`${p}.problemasCondicoes[${j}]: CID-10 inválido`);
      if (!pc.cid10 && !pc.ciap) e.push(`${p}.problemasCondicoes[${j}]: informe CID-10 ou CIAP`);
    });
    if (a.problemasCondicoes && a.problemasCondicoes.length > 20) e.push(`${p}: no máximo 20 problemas/condições`);
  });
  return e;
}

export function serializarFichaAtendimentoIndividual(f: FichaAtendimentoIndividual, agora = Date.now()): Uint8Array {
  const erros = validarFichaAtendimentoIndividual(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  return serializar(ESQ_ATENDIMENTO_INDIVIDUAL_MASTER, f as unknown as Record<string, unknown>);
}

/** DadoTransporte (tipo 4) serializado, pronto para virar um arquivo .esus. */
export function dadoTransporteAtendimentoIndividual(f: FichaAtendimentoIndividual, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const l = f.headerTransport.lotacaoFormPrincipal;
  return dadoTransporteComTipo({ uuid: f.uuidFicha, tipo: TIPO_DADO_SERIALIZADO.atendimentoIndividual, cnes: l.cnes, ibge: f.headerTransport.codigoIbgeMunicipio, ine: l.ine, dado: serializarFichaAtendimentoIndividual(f, agora) }, inst, numLote);
}
void serializar;
