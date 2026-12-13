/** Tipos de entrada de estoque (SIGSS: tb_tipo_entrada_estoque). Só "Compra" exige nota fiscal e fornecedor, como no SIGSS. */
export const TIPOS_ENTRADA = { COMPRA: "Compra", DOACAO: "Doação", RETORNO: "Retorno", PERMUTA: "Permuta", EMPRESTIMO: "Empréstimo", DEVOLUCAO_EMPRESTIMO: "Devolução de empréstimo", INICIO_ESTOQUE: "Início de estoque" } as const;
export type TipoEntrada = keyof typeof TIPOS_ENTRADA;
