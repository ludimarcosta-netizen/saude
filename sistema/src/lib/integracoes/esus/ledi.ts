/**
 * e-SUS APS — LEDI APS (8.7.5, PEC 5.6.2+). Fonte: integracao.esusaps.bridge.ufsc.tech/ledi (lido em 2026-12-10).
 * Modelos, validações e requisições conforme a documentação. A serialização Thrift/XML NÃO está implementada:
 * exige o IDL/XSD oficial, que as páginas de documentação não publicam (ver docs/integracoes.md).
 */
import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";

export const TIPO_DADO_SERIALIZADO = {
  cadastroIndividual: 2, cadastroDomiciliar: 3, atendimentoIndividual: 4, atendimentoOdontologico: 5,
  atividadeColetiva: 6, procedimentos: 7, visitaDomiciliar: 8, atendimentoDomiciliar: 10,
  avaliacaoElegibilidade: 11, marcadoresConsumoAlimentar: 12, complementarZika: 13, vacinacao: 14, cuidadoCompartilhado: 16,
} as const;

export interface DadoInstalacao {
  contraChave: string; // "<Nome do software> - Versão"
  uuidInstalacao: string;
  cpfOuCnpj: string; // 11–15
  nomeOuRazaoSocial: string;
  fone?: string;
  email?: string;
}

export interface UnicaLotacaoHeader {
  profissionalCNS: string;
  cboCodigo_2002: string;
  cnes: string;
  ine?: string;
  dataAtendimento: number; // epoch ms
  codigoIbgeMunicipio: string;
}

export interface VacinaRow {
  imunobiologico: number;
  estrategiaVacinacao?: number;
  dose: number;
  lote?: string;
  coRndsFabricante?: string;
  grupoAtendimento?: number;
  stRegistroAnterior: boolean;
  dataRegistroAnterior?: number;
  cboPrescritorCodigo2002?: string;
  cid10MotivoIndicacao?: string;
  stPesquisaClinica: boolean;
  viaAdministracao: number;
  localAplicacao: number;
}

export interface FichaVacinacaoChild {
  turno: number;
  numProntuario?: string;
  cnsCidadao?: string;
  cpfCidadao?: string;
  dtNascimento: number;
  sexo: number;
  localAtendimento: number;
  viajante: boolean;
  vacinas: VacinaRow[];
  dataHoraInicialAtendimento: number;
  dataHoraFinalAtendimento: number;
  stNaoPossuiCpf: boolean;
  justificativaNaoPossuiCpf?: number;
}

export interface FichaVacinacaoMaster {
  uuidFicha: string;
  tpCdsOrigem: number; // deve ser 3 (sistemas de terceiros)
  headerTransport: UnicaLotacaoHeader;
  vacinacoes: FichaVacinacaoChild[];
}

const ANO_MS = 365.25 * 24 * 3600 * 1000;
const LOTE_OK = /^[A-Za-z0-9/.\-]{1,30}$/;

/** Valida a ficha contra as regras documentadas. Retorna lista de erros (vazia = conforme). */
export function validarFichaVacinacao(f: FichaVacinacaoMaster, agora = Date.now()): string[] {
  const e: string[] = [];
  const h = f.headerTransport;
  if (f.uuidFicha.length < 36 || f.uuidFicha.length > 44) e.push("uuidFicha deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(h.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{7}$/.test(h.cnes)) e.push("cnes deve ter 7 dígitos");
  if (h.ine !== undefined && !/^\d{10}$/.test(h.ine)) e.push("ine deve ter 10 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (f.vacinacoes.length < 1 || f.vacinacoes.length > 99) e.push("vacinacoes deve ter 1–99 itens");

  f.vacinacoes.forEach((v, i) => {
    const p = `vacinacoes[${i}]`;
    if (v.cnsCidadao && v.cpfCidadao) e.push(`${p}: informe CNS ou CPF, não ambos`);
    if (v.cpfCidadao && !cpfValido(v.cpfCidadao)) e.push(`${p}: CPF inválido`);
    if (v.cnsCidadao && !cnsValido(v.cnsCidadao)) e.push(`${p}: CNS inválido`);
    if (v.stNaoPossuiCpf && !v.cnsCidadao) e.push(`${p}: sem CPF exige CNS`);
    if (!v.stNaoPossuiCpf && !v.cpfCidadao) e.push(`${p}: stNaoPossuiCpf=false exige CPF`);
    if (v.stNaoPossuiCpf && v.cpfCidadao) e.push(`${p}: stNaoPossuiCpf deve ser false quando há CPF`);
    if (v.dtNascimento > h.dataAtendimento) e.push(`${p}: nascimento após o atendimento`);
    if (h.dataAtendimento - v.dtNascimento > 130 * ANO_MS) e.push(`${p}: nascimento > 130 anos antes do atendimento`);
    if (v.localAtendimento < 1 || v.localAtendimento > 10) e.push(`${p}: localAtendimento deve ser 1–10`);
    if (v.dataHoraInicialAtendimento < h.dataAtendimento) e.push(`${p}: início antes de dataAtendimento`);
    if (v.dataHoraInicialAtendimento > v.dataHoraFinalAtendimento || v.dataHoraFinalAtendimento > agora) e.push(`${p}: horários inconsistentes`);
    if (v.vacinas.length < 1 || v.vacinas.length > 10) e.push(`${p}: vacinas deve ter 1–10 itens`);
    const vistos = new Set<number>();
    v.vacinas.forEach((r, j) => {
      const q = `${p}.vacinas[${j}]`;
      if (!r.stRegistroAnterior) {
        if (vistos.has(r.imunobiologico)) e.push(`${q}: imunobiológico repetido`);
        vistos.add(r.imunobiologico);
        if (r.estrategiaVacinacao === undefined) e.push(`${q}: estrategiaVacinacao obrigatória`);
        if (!r.lote) e.push(`${q}: lote obrigatório`);
        if (!r.coRndsFabricante) e.push(`${q}: coRndsFabricante obrigatório`);
        if (r.grupoAtendimento === undefined) e.push(`${q}: grupoAtendimento obrigatório`);
        if (r.dataRegistroAnterior !== undefined) e.push(`${q}: dataRegistroAnterior proibida sem registro anterior`);
      } else {
        if (r.dataRegistroAnterior === undefined) e.push(`${q}: dataRegistroAnterior obrigatória`);
        else if (r.dataRegistroAnterior < v.dtNascimento || r.dataRegistroAnterior > h.dataAtendimento) e.push(`${q}: dataRegistroAnterior fora do intervalo`);
        if (r.grupoAtendimento !== undefined) e.push(`${q}: grupoAtendimento proibido com registro anterior`);
      }
      if (r.lote !== undefined && !LOTE_OK.test(r.lote)) e.push(`${q}: lote com caracteres inválidos`);
      if (r.estrategiaVacinacao === 2 && (!r.cboPrescritorCodigo2002 || !r.cid10MotivoIndicacao)) e.push(`${q}: estratégia Especial exige CBO prescritor e CID-10`);
    });
  });
  return e;
}

/** Nome do arquivo dentro do lote: uuid do dado serializado + ".esus" (formato Thrift). */
export const nomeArquivoEsus = (uuidDadoSerializado: string) => `${uuidDadoSerializado}.esus`;

/** Requisições da API de recebimento do PEC (sem rede). Credenciais vêm do módulo "Integração" do PEC do município. */
export function requisicaoLogin(urlInstalacao: string, usuario: string, senha: string) {
  return { url: `${urlInstalacao}/api/recebimento/login`, method: "POST" as const, form: { usuario, senha } };
}
export function requisicaoEnvioFicha(urlInstalacao: string, jsessionId: string, ficha: Uint8Array) {
  return { url: `${urlInstalacao}/api/v1/recebimento/ficha`, method: "POST" as const, cookie: `JSESSIONID=${jsessionId}`, formFile: { campo: "ficha", conteudo: ficha } };
}

export class IdlOficialNecessario extends Error {
  constructor() {
    super("Serialização LEDI (Thrift TBinaryProtocol/XML) requer o IDL/XSD oficial da versão vigente; ainda não obtido.");
  }
}
export function serializarFichaVacinacao(ficha: FichaVacinacaoMaster): Uint8Array {
  void ficha;
  throw new IdlOficialNecessario();
}
