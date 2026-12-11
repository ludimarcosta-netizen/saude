import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi, type UnicaLotacaoHeader } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Cadastro Individual (LEDI APS 8.7.5, cadastro_individual.thrift; ids conferidos no IDL público laboratoriobridge/esusaps-integracao).
// Subconjunto: identificação do cidadão (nome, nascimento, sexo, raça/cor, nacionalidade, filiação, CNS/CPF, contato) e "ficha atualizada".
// Condições de saúde, situação de rua e informações sociodemográficas NÃO são enviadas: o sistema ainda não as coleta e não inventa valor.
export const ESQ_IDENTIFICACAO: Esquema = {
  codigoIbgeMunicipioNascimento: { id: 2, t: "string" },
  nomeCidadao: { id: 8, t: "string" }, dataNascimentoCidadao: { id: 3, t: "i64" }, sexoCidadao: { id: 16, t: "i64" }, racaCorCidadao: { id: 15, t: "i64" },
  nacionalidadeCidadao: { id: 7, t: "i64" }, nomeMaeCidadao: { id: 9, t: "string" }, desconheceNomeMae: { id: 5, t: "bool" },
  nomePaiCidadao: { id: 19, t: "string" }, desconheceNomePai: { id: 20, t: "bool" },
  cnsCidadao: { id: 10, t: "string" }, cpfCidadao: { id: 26, t: "string" }, stNaoPossuiCpf: { id: 31, t: "bool" }, justificativaNaoPossuiCpf: { id: 32, t: "i64" },
  telefoneCelular: { id: 12, t: "string" }, emailCidadao: { id: 6, t: "string" }, statusEhResponsavel: { id: 17, t: "bool" },
  cnsResponsavelFamiliar: { id: 11, t: "string" }, cpfResponsavelFamiliar: { id: 27, t: "string" }, microArea: { id: 24, t: "string" }, stForaArea: { id: 25, t: "bool" },
};
export const ESQ_SITUACAO_RUA: Esquema = { statusSituacaoRua: { id: 9, t: "bool" } };
export const ESQ_SOCIODEMOGRAFICAS: Esquema = { statusDesejaInformarOrientacaoSexual: { id: 10, t: "bool" }, statusDesejaInformarIdentidadeGenero: { id: 18, t: "bool" } };
export const ESQ_CADASTRO_INDIVIDUAL: Esquema = {
  emSituacaoDeRua: { id: 3, t: "struct", s: ESQ_SITUACAO_RUA }, informacoesSocioDemograficas: { id: 6, t: "struct", s: ESQ_SOCIODEMOGRAFICAS }, uuidFichaOriginadora: { id: 10, t: "string" },
  fichaAtualizada: { id: 4, t: "bool" }, identificacaoUsuarioCidadao: { id: 5, t: "struct", s: ESQ_IDENTIFICACAO },
  statusTermoRecusaCadastroIndividualAtencaoBasica: { id: 7, t: "bool" }, tpCdsOrigem: { id: 8, t: "i32" }, uuid: { id: 9, t: "string" },
  headerTransport: { id: 13, t: "struct", s: ESQ_LOTACAO },
};

export interface IdentificacaoCidadao {
  codigoIbgeMunicipioNascimento: string; nomeCidadao: string; dataNascimentoCidadao: number; sexoCidadao: number; racaCorCidadao: number; nacionalidadeCidadao: number;
  nomeMaeCidadao?: string; desconheceNomeMae?: boolean; nomePaiCidadao?: string; desconheceNomePai?: boolean;
  cnsCidadao?: string; cpfCidadao?: string; stNaoPossuiCpf?: boolean; justificativaNaoPossuiCpf?: number;
  telefoneCelular?: string; emailCidadao?: string; statusEhResponsavel?: boolean; cnsResponsavelFamiliar?: string; cpfResponsavelFamiliar?: string;
  microArea?: string; stForaArea?: boolean;
}
export interface FichaCadastroIndividual {
  uuid: string; tpCdsOrigem: number; fichaAtualizada: boolean; statusTermoRecusaCadastroIndividualAtencaoBasica: boolean;
  uuidFichaOriginadora: string; headerTransport: UnicaLotacaoHeader; identificacaoUsuarioCidadao: IdentificacaoCidadao;
  emSituacaoDeRua: { statusSituacaoRua: boolean };
  // Deliberadamente false: o sistema não coleta; "não deseja informar" é o valor honesto para dado não registrado.
  informacoesSocioDemograficas: { statusDesejaInformarOrientacaoSexual: boolean; statusDesejaInformarIdentidadeGenero: boolean };
}

export function validarFichaCadastroIndividual(f: FichaCadastroIndividual, agora = Date.now()): string[] {
  const e: string[] = [], h = f.headerTransport, i = f.identificacaoUsuarioCidadao;
  if (f.uuid.length < 36 || f.uuid.length > 44) e.push("uuid deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(h.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(h.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(h.cnes)) e.push("cnes deve ter 7 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (i.nomeCidadao.trim().length < 3 || i.nomeCidadao.length > 70) e.push("nomeCidadao deve ter 3–70 caracteres");
  if (i.dataNascimentoCidadao > h.dataAtendimento) e.push("nascimento após a data do cadastro");
  if (![0, 1, 4].includes(i.sexoCidadao)) e.push("sexoCidadao inválido");
  if (!/^\d{7}$/.test(i.codigoIbgeMunicipioNascimento)) e.push("codigoIbgeMunicipioNascimento deve ter 7 dígitos");
  if (i.cnsResponsavelFamiliar && i.cpfResponsavelFamiliar) e.push("informe CPF ou CNS do responsável familiar, não ambos");
  if (![1, 2, 3, 4, 5].includes(i.racaCorCidadao)) e.push("racaCorCidadao deve ser 1–5");
  if (![1, 2, 3].includes(i.nacionalidadeCidadao)) e.push("nacionalidadeCidadao deve ser 1–3");
  if (!i.desconheceNomeMae && !i.nomeMaeCidadao?.trim()) e.push("informe o nome da mãe ou marque como desconhecido");
  if (i.cpfCidadao && !cpfValido(i.cpfCidadao)) e.push("CPF inválido");
  if (i.cnsCidadao && !cnsValido(i.cnsCidadao)) e.push("CNS inválido");
  if (!i.cpfCidadao && !i.cnsCidadao) e.push("informe CPF ou CNS");
  if (!i.cpfCidadao && !i.stNaoPossuiCpf) e.push("sem CPF: marque stNaoPossuiCpf");
  return e;
}

export function serializarFichaCadastroIndividual(f: FichaCadastroIndividual, agora = Date.now()): Uint8Array {
  const erros = validarFichaCadastroIndividual(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  return serializar(ESQ_CADASTRO_INDIVIDUAL, f as unknown as Record<string, unknown>);
}

export function dadoTransporteCadastroIndividual(f: FichaCadastroIndividual, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const h = f.headerTransport;
  return dadoTransporteComTipo({ uuid: f.uuid, tipo: TIPO_DADO_SERIALIZADO.cadastroIndividual, cnes: h.cnes, ibge: h.codigoIbgeMunicipio, ine: h.ine, dado: serializarFichaCadastroIndividual(f, agora) }, inst, numLote);
}
