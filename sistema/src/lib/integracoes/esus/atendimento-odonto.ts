import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { ESQ_PROBLEMA_CONDICAO, ESQ_VARIAS_LOTACOES } from "./atendimento-individual";
import { dadoTransporteComTipo, TIPO_DADO_SERIALIZADO, type InstalacaoLedi } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Atendimento Odontológico (LEDI APS 8.7.5, ficha_atendimento_odonto.thrift; ids conferidos no IDL público
// laboratoriobridge/esusaps-integracao, layout-ras). Subconjunto: identificação, local/tipo/turno, tipos de consulta,
// procedimentos realizados (SIGTAP) e problemas/condições. Medicamentos, exames e encaminhamentos não são enviados.
export const ESQ_PROCEDIMENTO_QUANTIDADE: Esquema = { coMsProcedimento: { id: 1, t: "string" }, quantidade: { id: 2, t: "i32" } };
export const ESQ_ODONTO_CHILD: Esquema = {
  dtNascimento: { id: 1, t: "i64" }, cnsCidadao: { id: 2, t: "string" }, numProntuario: { id: 3, t: "string" },
  gestante: { id: 4, t: "bool" }, necessidadesEspeciais: { id: 5, t: "bool" }, localAtendimento: { id: 6, t: "i64" }, tipoAtendimento: { id: 7, t: "i64" },
  tiposEncamOdonto: { id: 8, t: "list", e: "i64" }, tiposFornecimOdonto: { id: 9, t: "list", e: "i64" }, tiposVigilanciaSaudeBucal: { id: 10, t: "list", e: "i64" },
  tiposConsultaOdonto: { id: 11, t: "list", e: "i64" }, procedimentosRealizados: { id: 12, t: "list", e: { s: ESQ_PROCEDIMENTO_QUANTIDADE } },
  sexo: { id: 14, t: "i64" }, turno: { id: 15, t: "i64" }, dataHoraInicialAtendimento: { id: 16, t: "i64" }, dataHoraFinalAtendimento: { id: 17, t: "i64" },
  cpfCidadao: { id: 18, t: "string" }, problemasCondicoes: { id: 28, t: "list", e: { s: ESQ_PROBLEMA_CONDICAO } },
  stCidadaoNaoPossuiCpf: { id: 32, t: "bool" }, justificativaCidadaoNaoPossuiCpf: { id: 33, t: "i64" },
};
export const ESQ_ODONTO_MASTER: Esquema = {
  uuidFicha: { id: 1, t: "string" }, headerTransport: { id: 2, t: "struct", s: ESQ_VARIAS_LOTACOES },
  atendimentosOdontologicos: { id: 3, t: "list", e: { s: ESQ_ODONTO_CHILD } }, tpCdsOrigem: { id: 4, t: "i32" },
};

export interface AtendimentoOdontoChild {
  dtNascimento: number; cnsCidadao?: string; cpfCidadao?: string; numProntuario?: string; gestante?: boolean; necessidadesEspeciais?: boolean;
  localAtendimento: number; tipoAtendimento: number; tiposEncamOdonto?: number[]; tiposFornecimOdonto?: number[]; tiposVigilanciaSaudeBucal?: number[]; tiposConsultaOdonto?: number[]; procedimentosRealizados?: { coMsProcedimento: string; quantidade: number }[];
  sexo: number; turno: number; dataHoraInicialAtendimento: number; dataHoraFinalAtendimento: number;
  problemasCondicoes?: { uuidProblema?: string; uuidEvolucaoProblema?: string; coSequencialEvolucao?: number; cid10?: string; ciap?: string; situacao?: number; isAvaliado?: boolean }[];
  stCidadaoNaoPossuiCpf?: boolean; justificativaCidadaoNaoPossuiCpf?: number;
}
export interface FichaAtendimentoOdonto {
  uuidFicha: string; tpCdsOrigem: number;
  headerTransport: { lotacaoFormPrincipal: { profissionalCNS: string; cboCodigo_2002: string; cnes: string; ine?: string }; dataAtendimento: number; codigoIbgeMunicipio: string };
  atendimentosOdontologicos: AtendimentoOdontoChild[];
}

export function validarFichaAtendimentoOdonto(f: FichaAtendimentoOdonto, agora = Date.now()): string[] {
  const e: string[] = [];
  const h = f.headerTransport, l = h.lotacaoFormPrincipal;
  if (f.uuidFicha.length < 36 || f.uuidFicha.length > 44) e.push("uuidFicha deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(l.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(l.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(l.cnes)) e.push("cnes deve ter 7 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (f.atendimentosOdontologicos.length < 1 || f.atendimentosOdontologicos.length > 99) e.push("atendimentosOdontologicos deve ter 1–99 itens");
  f.atendimentosOdontologicos.forEach((a, i) => {
    const p = `atendimentosOdontologicos[${i}]`;
    if (a.cnsCidadao && a.cpfCidadao) e.push(`${p}: informe CNS ou CPF, não ambos`);
    if (!a.cnsCidadao && !a.cpfCidadao) e.push(`${p}: informe CNS ou CPF`);
    if (a.cpfCidadao && !cpfValido(a.cpfCidadao)) e.push(`${p}: CPF inválido`);
    if (a.cnsCidadao && !cnsValido(a.cnsCidadao)) e.push(`${p}: CNS inválido`);
    if (a.dtNascimento > h.dataAtendimento) e.push(`${p}: nascimento após o atendimento`);
    if (![1, 2, 3].includes(a.turno)) e.push(`${p}: turno deve ser 1, 2 ou 3`);
    if (a.dataHoraInicialAtendimento > a.dataHoraFinalAtendimento || a.dataHoraFinalAtendimento > agora) e.push(`${p}: horários inconsistentes`);
    (a.procedimentosRealizados ?? []).forEach((pr, j) => { if (!/^\d{10}$/.test(pr.coMsProcedimento) || pr.quantidade < 1) e.push(`${p}.procedimentosRealizados[${j}]: procedimento SIGTAP inválido`); });
  });
  return e;
}

export function serializarFichaAtendimentoOdonto(f: FichaAtendimentoOdonto, agora = Date.now()): Uint8Array {
  const erros = validarFichaAtendimentoOdonto(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  return serializar(ESQ_ODONTO_MASTER, f as unknown as Record<string, unknown>);
}

/** DadoTransporte (tipo 5) serializado, pronto para virar um arquivo .esus. */
export function dadoTransporteAtendimentoOdonto(f: FichaAtendimentoOdonto, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const l = f.headerTransport.lotacaoFormPrincipal;
  return dadoTransporteComTipo({ uuid: f.uuidFicha, tipo: TIPO_DADO_SERIALIZADO.atendimentoOdontologico, cnes: l.cnes, ibge: f.headerTransport.codigoIbgeMunicipio, ine: l.ine, dado: serializarFichaAtendimentoOdonto(f, agora) }, inst, numLote);
}
