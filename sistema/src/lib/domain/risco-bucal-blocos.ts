/** Blocos do formulário, conforme os prefixos das colunas do SIGSS (cb, ca, co, cs); a ordem é a de exibição. */
export const BLOCOS_BUCAL: readonly { titulo: string; chaves: readonly string[] }[] = [
  { titulo: "Condições gerais de saúde", chaves: ["condicao_cronica", "deficien_intelectual", "acamado"] },
  { titulo: "Autocuidado e hábitos", chaves: ["deleterios", "exposicao_solar", "higie_dent_fluoretado", "higiene_supervisionada", "ingerir_cariogenicos", "usa_droga_alcool", "usa_fio_dental", "utl_chupeta_adocada", "utl_servico_odonto"] },
  { titulo: "Condições odontológicas", chaves: ["biofilme_visivel", "dente_mobilidade", "denticao_funcional", "fator_biofilme", "gengivite", "lesao_bucal", "lesao_carie_ativa", "ma_formacao_dental"] },
  { titulo: "Condições socioeconômicas", chaves: ["escolaridade_responsavel", "escova_dental", "origem_agua", "renda_familiar"] },
];
