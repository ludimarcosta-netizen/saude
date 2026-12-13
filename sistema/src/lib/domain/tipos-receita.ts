/** Tipos de receita do SIGSS (tb_tipo_receita). `vias`: número de vias impressas; `identificaComprador`: imprime o quadro de identificação do comprador e do fornecedor. */
export const TIPOS_RECEITA = {
  COMUM: { nome: "Comum", vias: 1, identificaComprador: false },
  ESPECIAL: { nome: "Especial", vias: 1, identificaComprador: false },
  "2_VIAS": { nome: "2 vias", vias: 2, identificaComprador: false },
  FORMULARIO_AMARELA: { nome: "Formulário amarela", vias: 2, identificaComprador: true },
  CONTROLE_ESPECIAL: { nome: "Controle especial", vias: 2, identificaComprador: true },
  ANTIMICROBIANO: { nome: "Antimicrobiano", vias: 2, identificaComprador: true },
  OUTRO: { nome: "Outro", vias: 1, identificaComprador: false },
} as const;
export type TipoReceita = keyof typeof TIPOS_RECEITA;
export const CODIGOS_TIPO_RECEITA = Object.keys(TIPOS_RECEITA) as [TipoReceita, ...TipoReceita[]];
