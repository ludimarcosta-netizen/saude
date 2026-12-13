/** Tipos de bloqueio de cadastro (SIGSS tb_tipo_bloqueio). */
export const TIPOS_BLOQUEIO = { OBITO: "Óbito", CADASTRO_INCOMPLETO: "Cadastro incompleto", OUTRO_MUNICIPIO: "Outro município", FALTA_DOCUMENTACAO: "Falta de documentação", OUTROS_MOTIVOS: "Outros motivos", ABSENTEISMO: "Absenteísmo" } as const;
export type TipoBloqueio = keyof typeof TIPOS_BLOQUEIO;
