import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi, type UnicaLotacaoHeader } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Atividade Coletiva (LEDI APS, ficha_atividade_coletiva.thrift; ids conferidos no IDL público laboratoriobridge/esusaps-integracao).
// Aqui só se gera o tipo 6 "Avaliação / procedimento coletivo" (o que o cadastro de Procedimentos Coletivos registra: procedimento SIGTAP,
// profissionais, participantes nominais com medidas). Temas para saúde e práticas em saúde ficam de fora: o domínio do SIGSS (16 e 13 itens) não bate
// com o do exemplo oficial (códigos até 21 e 30) e são opcionais no leiaute; não se inventa valor.
export const ESQ_PARTICIPANTE: Esquema = {
  cnsParticipante: { id: 1, t: "string" }, dataNascimento: { id: 2, t: "i64" }, avaliacaoAlterada: { id: 3, t: "bool" }, peso: { id: 4, t: "double" }, altura: { id: 5, t: "double" },
  cessouHabitoFumar: { id: 6, t: "bool" }, abandonouGrupo: { id: 7, t: "bool" }, sexo: { id: 8, t: "i64" }, cpfParticipante: { id: 9, t: "string" },
  stCidadaoNaoPossuiCpf: { id: 10, t: "bool" }, justificativaCidadaoNaoPossuiCpf: { id: 11, t: "i64" },
};
export const ESQ_PROFISSIONAL_CBO: Esquema = { cnsProfissional: { id: 1, t: "string" }, codigoCbo2002: { id: 2, t: "string" } };
export const ESQ_ATIVIDADE_COLETIVA: Esquema = {
  uuidFicha: { id: 1, t: "string" }, outraLocalidade: { id: 4, t: "string" }, inep: { id: 7, t: "i64" }, numParticipantes: { id: 11, t: "i32" }, numAvaliacoesAlteradas: { id: 12, t: "i32" },
  profissionais: { id: 13, t: "list", e: { s: ESQ_PROFISSIONAL_CBO } }, atividadeTipo: { id: 14, t: "i64" }, temasParaReuniao: { id: 15, t: "list", e: "i64" }, publicoAlvo: { id: 16, t: "list", e: "i64" },
  participantes: { id: 18, t: "list", e: { s: ESQ_PARTICIPANTE } }, tbCdsOrigem: { id: 19, t: "i32" }, cnesLocalAtividade: { id: 21, t: "string" }, procedimento: { id: 22, t: "string" },
  turno: { id: 23, t: "i64" }, headerTransport: { id: 24, t: "struct", s: ESQ_LOTACAO }, temasParaSaude: { id: 25, t: "list", e: "i64" }, praticasEmSaude: { id: 26, t: "list", e: "i64" },
  pseEducacao: { id: 27, t: "bool" }, pseSaude: { id: 28, t: "bool" },
};
export const ATIVIDADE_TIPO_AVALIACAO_PROCEDIMENTO_COLETIVO = 6;

export interface ParticipanteAtividade {
  cnsParticipante?: string; cpfParticipante?: string; stCidadaoNaoPossuiCpf?: boolean; justificativaCidadaoNaoPossuiCpf?: number;
  dataNascimento: number; sexo: number; avaliacaoAlterada: boolean; peso?: number; altura?: number; cessouHabitoFumar: boolean; abandonouGrupo: boolean;
}
export interface FichaAtividadeColetiva {
  uuidFicha: string; tbCdsOrigem: number; headerTransport: UnicaLotacaoHeader; atividadeTipo: number; procedimento: string; cnesLocalAtividade: string;
  profissionais: { cnsProfissional: string; codigoCbo2002: string }[]; publicoAlvo: number[]; participantes: ParticipanteAtividade[];
  numParticipantes: number; numAvaliacoesAlteradas: number; turno?: number; inep?: number; pseEducacao: boolean; pseSaude: boolean;
}

export function validarFichaAtividadeColetiva(f: FichaAtividadeColetiva, agora = Date.now()): string[] {
  const e: string[] = [], h = f.headerTransport;
  if (f.uuidFicha.length < 36 || f.uuidFicha.length > 44) e.push("uuidFicha deve ter 36–44 caracteres");
  if (f.tbCdsOrigem !== 3) e.push("tbCdsOrigem deve ser 3");
  if (!cnsValido(h.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(h.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(h.cnes)) e.push("cnes deve ter 7 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (f.atividadeTipo !== ATIVIDADE_TIPO_AVALIACAO_PROCEDIMENTO_COLETIVO) e.push("só o tipo 6 (avaliação/procedimento coletivo) é gerado");
  if (!/^\d{10}$/.test(f.procedimento)) e.push("procedimento SIGTAP deve ter 10 dígitos");
  if (!/^\d{7}$/.test(f.cnesLocalAtividade)) e.push("cnesLocalAtividade deve ter 7 dígitos");
  if (f.profissionais.length < 1 || f.profissionais.length > 99) e.push("profissionais deve ter 1–99 itens");
  f.profissionais.forEach((p, i) => { if (!cnsValido(p.cnsProfissional)) e.push(`profissionais[${i}]: CNS inválido`); if (!/^\d{6}$/.test(p.codigoCbo2002)) e.push(`profissionais[${i}]: CBO deve ter 6 dígitos`); });
  if (f.publicoAlvo.length < 1) e.push("público-alvo não informado");
  if (f.publicoAlvo.some((x) => !Number.isInteger(x) || x < 1 || x > 17)) e.push("público-alvo fora do domínio 1–17");
  if (f.turno !== undefined && ![1, 2, 3].includes(f.turno)) e.push("turno deve ser 1, 2 ou 3");
  if (f.inep !== undefined && !/^\d{8}$/.test(String(f.inep))) e.push("INEP deve ter 8 dígitos");
  if (f.pseEducacao && f.pseSaude) e.push("PSE: informe educação ou saúde, não ambos");
  // O total pode ser maior que a lista nominal (o exemplo oficial tem 5 participantes e 2 nominais); a lista é opcional.
  const alteradas = f.participantes.filter((p) => p.avaliacaoAlterada).length;
  if (!Number.isInteger(f.numParticipantes) || f.numParticipantes < Math.max(1, f.participantes.length) || f.numParticipantes > 999) e.push("numParticipantes deve ser de 1 a 999 e não menor que a lista nominal");
  if (!Number.isInteger(f.numAvaliacoesAlteradas) || f.numAvaliacoesAlteradas < alteradas || f.numAvaliacoesAlteradas > f.numParticipantes) e.push("numAvaliacoesAlteradas não pode ser menor que os nominais alterados nem maior que o total");
  f.participantes.forEach((p, i) => {
    const r = `participantes[${i}]`;
    if (p.cpfParticipante && !cpfValido(p.cpfParticipante)) e.push(`${r}: CPF inválido`);
    if (p.cnsParticipante && !cnsValido(p.cnsParticipante)) e.push(`${r}: CNS inválido`);
    if (!p.cpfParticipante && !p.cnsParticipante) e.push(`${r}: informe CPF ou CNS`);
    if (p.cpfParticipante && p.cnsParticipante) e.push(`${r}: informe CPF ou CNS, não ambos`);
    if (![0, 1, 4].includes(p.sexo)) e.push(`${r}: sexo fora do domínio`);
    if (p.dataNascimento > agora) e.push(`${r}: nascimento no futuro`);
  });
  return e;
}
export function serializarFichaAtividadeColetiva(f: FichaAtividadeColetiva, agora = Date.now()): Uint8Array {
  const erros = validarFichaAtividadeColetiva(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  return serializar(ESQ_ATIVIDADE_COLETIVA, f as unknown as Record<string, unknown>);
}
export function dadoTransporteAtividadeColetiva(f: FichaAtividadeColetiva, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const h = f.headerTransport;
  return dadoTransporteComTipo({ uuid: f.uuidFicha, tipo: TIPO_DADO_SERIALIZADO.atividadeColetiva, cnes: h.cnes, ibge: h.codigoIbgeMunicipio, ine: h.ine, dado: serializarFichaAtividadeColetiva(f, agora) }, inst, numLote);
}
