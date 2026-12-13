import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi, type UnicaLotacaoHeader } from "./ledi";
import { serializar, type Esquema } from "./thrift";

// Ficha de Atividade Coletiva (LEDI APS, ficha_atividade_coletiva.thrift; ids conferidos no IDL público laboratoriobridge/esusaps-integracao).
// Aqui só se gera o tipo 6 "Avaliação / procedimento coletivo" (o que o cadastro de Procedimentos Coletivos registra: procedimento SIGTAP,
// profissionais, participantes nominais com medidas). Regras conferidas no PEC de treinamento 5.6.8 (AtividadeColetivaSaudeInputValidator): turno, ao menos um
// participante nominal e ao menos uma prática em saúde são obrigatórios; o procedimento só é aceito quando a prática "Outro procedimento coletivo" (30) está marcada.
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
export const PRATICA_OUTRO_PROCEDIMENTO_COLETIVO = 30;
/** Domínio único de temas para saúde e práticas em saúde (códigos do PEC 5.6.8, CdsPraticasTemaSaudeDbEnum). */
export const TEMA_PRATICA: Record<number, { tipo: "tema" | "pratica"; nome: string }> = {
  1: { tipo: "tema", nome: "Alimentação saudável" }, 2: { tipo: "pratica", nome: "Aplicação tópica de flúor" }, 3: { tipo: "pratica", nome: "Saúde ocular" },
  4: { tipo: "tema", nome: "Autocuidado de pessoas com doenças crônicas" }, 5: { tipo: "tema", nome: "Cidadania e direitos humanos" }, 6: { tipo: "tema", nome: "Saúde do trabalhador" },
  7: { tipo: "tema", nome: "Prevenção ao uso de álcool, tabaco e outras drogas" }, 8: { tipo: "tema", nome: "Envelhecimento (climatério, andropausa, etc)" },
  9: { tipo: "pratica", nome: "Escovação dental supervisionada" }, 10: { tipo: "tema", nome: "Plantas medicinais / Fitoterapia" }, 11: { tipo: "pratica", nome: "Práticas corporais e atividade física" },
  12: { tipo: "pratica", nome: "Outras práticas" }, 13: { tipo: "tema", nome: "Prevenção da violência e promoção da cultura da paz" }, 14: { tipo: "tema", nome: "Saúde ambiental" },
  15: { tipo: "tema", nome: "Saúde bucal" }, 16: { tipo: "tema", nome: "Saúde mental" }, 17: { tipo: "tema", nome: "Saúde sexual e reprodutiva" }, 18: { tipo: "tema", nome: "Semana saúde na escola" },
  19: { tipo: "tema", nome: "Agravos e doenças negligenciadas" }, 20: { tipo: "pratica", nome: "Antropometria" }, 21: { tipo: "tema", nome: "Outros temas" }, 22: { tipo: "pratica", nome: "Saúde auditiva" },
  23: { tipo: "pratica", nome: "Desenvolvimento da linguagem" }, 24: { tipo: "pratica", nome: "Verificação da situação vacinal" }, 25: { tipo: "pratica", nome: "PNCT sessão 1" },
  26: { tipo: "pratica", nome: "PNCT sessão 2" }, 27: { tipo: "pratica", nome: "PNCT sessão 3" }, 28: { tipo: "pratica", nome: "PNCT sessão 4" }, 29: { tipo: "tema", nome: "Ações de combate ao Aedes aegypti" },
  30: { tipo: "pratica", nome: "Outro procedimento coletivo" }, 31: { tipo: "tema", nome: "Amamentação" }, 32: { tipo: "tema", nome: "Alimentação complementar saudável" },
  33: { tipo: "pratica", nome: "Fornecimento de kit bucal" }, 34: { tipo: "pratica", nome: "PNCT manutenção" },
};
/** Marcadores do SIGSS (guardados em pse.marcadores, também nos registros importados) → código do domínio acima. O SIGSS usava "pratica_" para temas e práticas juntos. */
export const MARCADOR_TEMA_PRATICA: Record<string, number> = {
  pratica_alim_saudavel: 1, pratica_apli_top_fluor: 2, pratica_acu_visual: 3, pratica_auto_doe_cronica: 4, pratica_cid_dir_hum: 5, pratica_saude_trab: 6, pratica_dep_alcool: 7,
  pratica_envelhecimento: 8, pratica_esc_dental_super: 9, pratica_at_corp_fis: 11, praticas_outras: 12, pratica_prev_vi_cul_paz: 13, pratica_saude_amb: 14, pratica_saude_bucal: 15,
  pratica_saude_mental: 16, pratica_saude_sexual: 17, pratica_saude_escola: 18, pratica_agravo_neg: 19, pratica_antropometria: 20, pratica_outros: 21, pratica_sauditiva: 22,
  pratica_desenv_ling: 23, pratica_ver_sau_vac: 24, pratica_pnct1: 25, pratica_pnct2: 26, pratica_pnct3: 27, pratica_pnct4: 28, acoes_comb_aedes_aegypti: 29, outro_procedimento: 30,
  pratica_amamentacao: 31, pratica_alim_comp_saud: 32,
};
/** Marcadores de público-alvo do SIGSS → domínio 1–17. */
export const MARCADOR_PUBLICO: Record<string, number> = {
  publico_comunidade: 1, publico_crianca0a3anos: 2, publico_crianca4a5anos: 3, publico_crianca6a11anos: 4, publico_adolescente: 5, publico_mulher: 6, publico_gestante: 7, publico_homem: 8,
  publico_familiar: 9, publico_idoso: 10, publico_doente_cronico: 11, publico_usu_tabaco: 12, publico_usu_alcool: 13, publico_usu_drogas: 14, publico_pess_transtorno: 15, publico_prof_educacao: 16, publico_outros: 17,
};
/** Deriva temas, práticas, público-alvo e setor do PSE dos marcadores do SIGSS; marcador desconhecido é ignorado. */
export function derivarDeMarcadores(marcadores: string[]) {
  const cods = [...new Set(marcadores.map((m) => MARCADOR_TEMA_PRATICA[m]).filter((x): x is number => !!x))].sort((a, b) => a - b);
  return {
    temas: cods.filter((c) => TEMA_PRATICA[c].tipo === "tema"), praticas: cods.filter((c) => TEMA_PRATICA[c].tipo === "pratica"),
    publicoAlvo: [...new Set(marcadores.map((m) => MARCADOR_PUBLICO[m]).filter((x): x is number => !!x))].sort((a, b) => a - b),
    setor: marcadores.includes("pse_educacao") ? ("EDUCACAO" as const) : marcadores.includes("pse_saude") ? ("SAUDE" as const) : undefined,
  };
}

export interface ParticipanteAtividade {
  cnsParticipante?: string; cpfParticipante?: string; stCidadaoNaoPossuiCpf?: boolean; justificativaCidadaoNaoPossuiCpf?: number;
  dataNascimento: number; sexo: number; avaliacaoAlterada: boolean; peso?: number; altura?: number; cessouHabitoFumar: boolean; abandonouGrupo: boolean;
}
export interface FichaAtividadeColetiva {
  uuidFicha: string; tbCdsOrigem: number; headerTransport: UnicaLotacaoHeader; atividadeTipo: number; procedimento?: string; cnesLocalAtividade: string; temasParaSaude?: number[]; praticasEmSaude: number[];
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
  const praticas = f.praticasEmSaude, outroProc = praticas.includes(PRATICA_OUTRO_PROCEDIMENTO_COLETIVO);
  if (praticas.length < 1) e.push("práticas em saúde não informadas (obrigatório no PEC)");
  if (praticas.some((c) => TEMA_PRATICA[c]?.tipo !== "pratica")) e.push("práticas em saúde com código fora do domínio");
  if ((f.temasParaSaude ?? []).some((c) => TEMA_PRATICA[c]?.tipo !== "tema")) e.push("temas para saúde com código fora do domínio");
  if (outroProc && !/^\d{10}$/.test(f.procedimento ?? "")) e.push("procedimento SIGTAP deve ter 10 dígitos quando a prática é outro procedimento coletivo");
  if (!outroProc && f.procedimento) e.push("procedimento só é aceito com a prática 'Outro procedimento coletivo'");
  if (!/^\d{7}$/.test(f.cnesLocalAtividade)) e.push("cnesLocalAtividade deve ter 7 dígitos");
  if (f.profissionais.length < 1 || f.profissionais.length > 99) e.push("profissionais deve ter 1–99 itens");
  f.profissionais.forEach((p, i) => { if (!cnsValido(p.cnsProfissional)) e.push(`profissionais[${i}]: CNS inválido`); if (!/^\d{6}$/.test(p.codigoCbo2002)) e.push(`profissionais[${i}]: CBO deve ter 6 dígitos`); });
  if (f.publicoAlvo.length < 1) e.push("público-alvo não informado");
  if (f.publicoAlvo.some((x) => !Number.isInteger(x) || x < 1 || x > 17)) e.push("público-alvo fora do domínio 1–17");
  if (f.turno === undefined || ![1, 2, 3].includes(f.turno)) e.push("turno deve ser 1, 2 ou 3 (obrigatório no PEC)");
  if (f.inep !== undefined && !/^\d{8}$/.test(String(f.inep))) e.push("INEP deve ter 8 dígitos");
  if (f.pseEducacao && f.pseSaude) e.push("PSE: informe educação ou saúde, não ambos");
  // O total pode ser maior que a lista nominal (o exemplo oficial tem 5 participantes e 2 nominais), mas o PEC exige ao menos um nominal.
  if (f.participantes.length < 1) e.push("sem participantes nominais (obrigatório no PEC)");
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
