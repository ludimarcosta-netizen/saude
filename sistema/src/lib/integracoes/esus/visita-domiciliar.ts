import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi, type UnicaLotacaoHeader } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Visita Domiciliar e Territorial (LEDI APS 8.7.5, ficha_visita_domiciliar.thrift; ids do IDL público laboratoriobridge/esusaps-integracao).
// Subconjunto: identificação do cidadão, turno, motivos (códigos do PEC, ver dominios.ts), desfecho, microárea e tipo de imóvel.
export const ESQ_VISITA_CHILD: Esquema = {
  turno: { id: 1, t: "i64" }, numProntuario: { id: 2, t: "string" }, cnsCidadao: { id: 3, t: "string" }, dtNascimento: { id: 4, t: "i64" }, sexo: { id: 5, t: "i64" },
  statusVisitaCompartilhadaOutroProfissional: { id: 6, t: "bool" }, motivosVisita: { id: 7, t: "list", e: "i64" }, desfecho: { id: 8, t: "i64" },
  microArea: { id: 9, t: "string" }, stForaArea: { id: 10, t: "bool" }, tipoDeImovel: { id: 11, t: "i64" }, cpfCidadao: { id: 14, t: "string" },
  stCidadaoNaoPossuiCpf: { id: 24, t: "bool" }, justificativaCidadaoNaoPossuiCpf: { id: 25, t: "i64" },
};
export const ESQ_VISITA_MASTER: Esquema = {
  uuidFicha: { id: 1, t: "string" }, tpCdsOrigem: { id: 2, t: "i32" }, headerTransport: { id: 3, t: "struct", s: ESQ_LOTACAO },
  visitasDomiciliares: { id: 4, t: "list", e: { s: ESQ_VISITA_CHILD } },
};
export interface VisitaChild {
  turno: number; numProntuario?: string; cnsCidadao?: string; cpfCidadao?: string; stCidadaoNaoPossuiCpf?: boolean; justificativaCidadaoNaoPossuiCpf?: number;
  dtNascimento: number; sexo: number; statusVisitaCompartilhadaOutroProfissional?: boolean; motivosVisita: number[]; desfecho: number; microArea?: string; stForaArea?: boolean; tipoDeImovel?: number;
}
export interface FichaVisitaDomiciliar { uuidFicha: string; tpCdsOrigem: number; headerTransport: UnicaLotacaoHeader; visitasDomiciliares: VisitaChild[] }

export function validarFichaVisitaDomiciliar(f: FichaVisitaDomiciliar, agora = Date.now()): string[] {
  const e: string[] = [], h = f.headerTransport;
  if (f.uuidFicha.length < 36 || f.uuidFicha.length > 44) e.push("uuidFicha deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(h.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(h.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(h.cnes)) e.push("cnes deve ter 7 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (f.visitasDomiciliares.length < 1 || f.visitasDomiciliares.length > 99) e.push("visitasDomiciliares deve ter 1–99 itens");
  f.visitasDomiciliares.forEach((v, i) => {
    const p = `visitasDomiciliares[${i}]`;
    if (![1, 2, 3].includes(v.turno)) e.push(`${p}: turno deve ser 1, 2 ou 3`);
    if (![1, 2, 3].includes(v.desfecho)) e.push(`${p}: desfecho deve ser 1, 2 ou 3`);
    if (v.cpfCidadao && !cpfValido(v.cpfCidadao)) e.push(`${p}: CPF inválido`);
    if (v.cnsCidadao && !cnsValido(v.cnsCidadao)) e.push(`${p}: CNS inválido`);
    if (!v.cpfCidadao && !v.cnsCidadao) e.push(`${p}: informe CPF ou CNS`);
    if (v.cpfCidadao && v.cnsCidadao) e.push(`${p}: informe CPF ou CNS, não ambos`);
    if (v.desfecho === 1 && v.motivosVisita.length === 0) e.push(`${p}: visita realizada exige ao menos um motivo`);
  });
  return e;
}
export function serializarFichaVisitaDomiciliar(f: FichaVisitaDomiciliar, agora = Date.now()): Uint8Array {
  const erros = validarFichaVisitaDomiciliar(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  return serializar(ESQ_VISITA_MASTER, f as unknown as Record<string, unknown>);
}
export function dadoTransporteVisitaDomiciliar(f: FichaVisitaDomiciliar, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const h = f.headerTransport;
  return dadoTransporteComTipo({ uuid: f.uuidFicha, tipo: TIPO_DADO_SERIALIZADO.visitaDomiciliar, cnes: h.cnes, ibge: h.codigoIbgeMunicipio, ine: h.ine, dado: serializarFichaVisitaDomiciliar(f, agora) }, inst, numLote);
}
