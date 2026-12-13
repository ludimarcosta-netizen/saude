// Tabelas de domínio do LEDI/PEC (extraídas do banco do PEC 5.6.8 de treinamento: tb_uf, tb_tipo_logradouro, tb_cds_visita_dom_motivo, tb_tipo_endereco).
/** UF: código IBGE (2 primeiros dígitos do município) → número DNE usado pelo e-SUS. */
export const UF_DNE: Record<string, string> = {
  "12": "01", "27": "02", "16": "03", "13": "04", "29": "05", "23": "06", "53": "07", "32": "08", "52": "10", "21": "11", "51": "12", "50": "13", "31": "14",
  "15": "15", "25": "16", "41": "17", "26": "18", "22": "19", "33": "20", "24": "21", "43": "22", "11": "23", "14": "09", "42": "25", "35": "26", "28": "27", "17": "24",
};
/** Tipos de logradouro mais usados (número DNE). Fora desta lista o cadastro vira pendência em vez de inventar código. */
export const TIPO_LOGRADOURO_DNE: Record<string, string> = {
  RUA: "081", AVENIDA: "008", TRAVESSA: "100", "PRAÇA": "065", PRACA: "065", ALAMEDA: "004", QUADRA: "077", BECO: "011", VILA: "104", ESTRADA: "031", "SERVIDÃO": "094", SERVIDAO: "094",
  PASSAGEM: "074", VIELA: "105", RODOVIA: "090", CAMINHO: "017", ACESSO: "001", VIA: "101", ESCADARIA: "690", CONJUNTO: "020", LARGO: "054", "CONDOMÍNIO": "485", CONDOMINIO: "485",
  LOTEAMENTO: "056", "ÁREA": "472", AREA: "472", LADEIRA: "053", SETOR: "095", RESIDENCIAL: "487", PARQUE: "072", "COLÔNIA": "021", COLONIA: "021", PASSEIO: "063",
};
/** "RUA GOIAS" → { dne: "081", nome: "GOIAS" }; sem tipo reconhecido devolve undefined. */
export function separarTipoLogradouro(logradouro: string): { dne: string; nome: string } | undefined {
  const m = logradouro.trim().match(/^(\S+)\s+(.+)$/);
  const dne = m && TIPO_LOGRADOURO_DNE[m[1].toUpperCase()];
  return m && dne ? { dne, nome: m[2].trim() } : undefined;
}
export const TIPO_ENDERECO_LOGRADOURO = 3; // 1 aldeia, 2 acampamento, 3 logradouro (confirmar contra tb_dim_tipo_endereco)
// Atenção: na ficha domiciliar o PEC valida pelos ids das tabelas tb_tipo_* (localização 83/84/205; situação de moradia 75–82, 204), não pela coluna 4 das tabelas de dimensão.
/** Motivo da visita domiciliar: chave do sistema → código LEDI (tb_cds_visita_dom_motivo). */
export const MOTIVO_VISITA_LEDI: Record<string, number> = {
  CADASTRAMENTO: 1, BUSCA_CONSULTA: 2, BUSCA_EXAME: 3, BUSCA_VACINA: 4, ACOMP_GESTANTE: 5, ACOMP_PUERPERA: 6, ACOMP_RECEM_NASCIDO: 7, ACOMP_CRIANCA: 8, ACOMP_DESNUTRICAO: 9,
  ACOMP_DEFICIENCIA: 10, ACOMP_HIPERTENSAO: 11, ACOMP_DIABETES: 12, ACOMP_ASMA: 13, ACOMP_DPOC: 14, ACOMP_CANCER: 15, ACOMP_DOENCA_CRONICA: 16, ACOMP_HANSENIASE: 17, ACOMP_TUBERCULOSE: 18,
  ACOMP_ACAMADO: 19, ACOMP_VULNERABILIDADE: 20, ACOMP_BOLSA_FAMILIA: 21, ACOMP_SAUDE_MENTAL: 22, ACOMP_ALCOOL: 23, ACOMP_DROGAS: 24, EGRESSO_INTERNACAO: 25, CONTROLE_AMBIENTAL: 26,
  CONVITE_ATIV_COLETIVA: 27, OUTROS: 28, VISITA_PERIODICA: 29, BUSCA_BOLSA_FAMILIA: 30, ORIENTACAO: 31, ACOMP_TABAGISTA: 33, ACOMP_IDOSO: 38,
};

/** Público-alvo da ficha de Atividade Coletiva (domínio 1–17, igual ao do SIGSS e ao exemplo oficial do e-SUS). */
export const PUBLICO_ALVO: Record<number, string> = { 1: "Comunidade em geral", 2: "Criança 0 a 3 anos", 3: "Criança 4 a 5 anos", 4: "Criança 6 a 11 anos", 5: "Adolescente", 6: "Mulher", 7: "Gestante", 8: "Homem", 9: "Familiares", 10: "Idoso", 11: "Pessoas com doenças crônicas", 12: "Usuário de tabaco", 13: "Usuário de álcool", 14: "Usuário de outras drogas", 15: "Pessoas com sofrimento ou transtorno mental", 16: "Profissional de educação", 17: "Outros" };
