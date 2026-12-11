import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi, type UnicaLotacaoHeader } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Cadastro Domiciliar (LEDI APS 8.7.5, cadastro_domiciliar.thrift; ids do IDL público laboratoriobridge/esusaps-integracao).
// Subconjunto: endereço do local de permanência, tipo de imóvel e famílias (responsável, nº de membros, prontuário familiar).
// Condição de moradia, animais e renda NÃO são enviados: o sistema não coleta e não inventa valor.
export const ESQ_ENDERECO: Esquema = {
  bairro: { id: 1, t: "string" }, cep: { id: 2, t: "string" }, codigoIbgeMunicipio: { id: 3, t: "string" }, complemento: { id: 4, t: "string" },
  nomeLogradouro: { id: 5, t: "string" }, numero: { id: 6, t: "string" }, numeroDneUf: { id: 7, t: "string" }, tipoLogradouroNumeroDne: { id: 10, t: "string" },
  stSemNumero: { id: 11, t: "bool" }, microArea: { id: 13, t: "string" }, stForaArea: { id: 14, t: "bool" },
};
export const ESQ_FAMILIA_ROW: Esquema = {
  dataNascimentoResponsavel: { id: 1, t: "i64" }, numeroCnsResponsavel: { id: 2, t: "string" }, numeroMembrosFamilia: { id: 3, t: "i32" },
  numeroProntuario: { id: 4, t: "string" }, cpfResponsavel: { id: 8, t: "string" },
};
export const ESQ_CONDICAO_MORADIA: Esquema = { localizacao: { id: 5, t: "i64" }, situacaoMoradiaPosseTerra: { id: 9, t: "i64" } };
export const ESQ_CADASTRO_DOMICILIAR: Esquema = {
  condicaoMoradia: { id: 2, t: "struct", s: ESQ_CONDICAO_MORADIA }, tipoEndereco: { id: 20, t: "i64" },
  enderecoLocalPermanencia: { id: 4, t: "struct", s: ESQ_ENDERECO }, familias: { id: 5, t: "list", e: { s: ESQ_FAMILIA_ROW } },
  fichaAtualizada: { id: 6, t: "bool" }, statusTermoRecusa: { id: 9, t: "bool" }, tpCdsOrigem: { id: 10, t: "i32" }, uuid: { id: 11, t: "string" }, uuidFichaOriginadora: { id: 12, t: "string" },
  tipoDeImovel: { id: 13, t: "i64" }, headerTransport: { id: 15, t: "struct", s: ESQ_LOTACAO },
};

export interface FichaCadastroDomiciliar {
  uuid: string; uuidFichaOriginadora: string; tpCdsOrigem: number; fichaAtualizada: boolean; statusTermoRecusa: boolean; tipoDeImovel: number; tipoEndereco: number; condicaoMoradia: { localizacao: number; situacaoMoradiaPosseTerra: number }; headerTransport: UnicaLotacaoHeader;
  enderecoLocalPermanencia: { nomeLogradouro: string; numero?: string; stSemNumero?: boolean; complemento?: string; bairro: string; cep?: string; codigoIbgeMunicipio: string; numeroDneUf: string; tipoLogradouroNumeroDne: string; microArea?: string; stForaArea?: boolean };
  familias: { dataNascimentoResponsavel: number; numeroCnsResponsavel?: string; cpfResponsavel?: string; numeroMembrosFamilia: number; numeroProntuario?: string }[];
}

export function validarFichaCadastroDomiciliar(f: FichaCadastroDomiciliar, agora = Date.now()): string[] {
  const e: string[] = [], h = f.headerTransport, a = f.enderecoLocalPermanencia;
  if (f.uuid.length < 36 || f.uuid.length > 44) e.push("uuid deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(h.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(h.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(h.cnes)) e.push("cnes deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (!a.nomeLogradouro.trim() || !a.bairro.trim()) e.push("logradouro e bairro são obrigatórios");
  if (!a.numero && !a.stSemNumero) e.push("informe o número ou marque sem número");
  if (!/^\d{7}$/.test(a.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (!/^\d{2}$/.test(a.numeroDneUf)) e.push("numeroDneUf deve ter 2 dígitos");
  if (!a.tipoLogradouroNumeroDne) e.push("tipo de logradouro (DNE) ausente");
  if (a.cep && !/^\d{8}$/.test(a.cep)) e.push("CEP inválido");
  if (!f.tipoDeImovel) e.push("tipoDeImovel ausente");
  if (!f.tipoEndereco) e.push("tipoEndereco ausente");
  if (!f.condicaoMoradia.localizacao || !f.condicaoMoradia.situacaoMoradiaPosseTerra) e.push("condição de moradia: localização e posse da terra são obrigatórias");
  if (f.familias.length < 1 || f.familias.length > 10) e.push("familias deve ter 1–10 itens");
  f.familias.forEach((x, i) => {
    const p = `familias[${i}]`;
    if (!x.numeroCnsResponsavel && !x.cpfResponsavel) e.push(`${p}: informe CNS ou CPF do responsável`);
    if (x.numeroCnsResponsavel && !cnsValido(x.numeroCnsResponsavel)) e.push(`${p}: CNS inválido`);
    if (x.cpfResponsavel && !cpfValido(x.cpfResponsavel)) e.push(`${p}: CPF inválido`);
    if (x.numeroMembrosFamilia < 1) e.push(`${p}: nº de membros inválido`);
  });
  return e;
}

export function serializarFichaCadastroDomiciliar(f: FichaCadastroDomiciliar, agora = Date.now()): Uint8Array {
  const erros = validarFichaCadastroDomiciliar(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  return serializar(ESQ_CADASTRO_DOMICILIAR, f as unknown as Record<string, unknown>);
}

export function dadoTransporteCadastroDomiciliar(f: FichaCadastroDomiciliar, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const h = f.headerTransport;
  return dadoTransporteComTipo({ uuid: f.uuid, tipo: TIPO_DADO_SERIALIZADO.cadastroDomiciliar, cnes: h.cnes, ibge: h.codigoIbgeMunicipio, ine: h.ine, dado: serializarFichaCadastroDomiciliar(f, agora) }, inst, numLote);
}
