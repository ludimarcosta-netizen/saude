export const PERFIS = ["ADMIN", "MEDICO", "ENFERMEIRO", "RECEPCAO", "FATURAMENTO", "FARMACEUTICO"] as const;
export type Perfil = (typeof PERFIS)[number];
export type Permissao = "cidadao:ler" | "cidadao:escrever" | "cidadao:excluir" | "vacina:registrar" | "integracao:ver" | "agenda:ler" | "agenda:escrever" | "prontuario:ler" | "prontuario:escrever" | "estoque:ler" | "estoque:escrever" | "faturamento:gerar" | "internacao:gerir" | "internacao:ler" | "vigilancia:notificar" | "vigilancia:ler" | "lab:solicitar" | "lab:processar" | "lab:ler" | "fila:emitir" | "fila:chamar" | "fila:ver" | "regulacao:solicitar" | "regulacao:regular" | "regulacao:ler" | "prescricao:escrever" | "evolucao:escrever" | "dose:administrar" | "cirurgia:agendar" | "cirurgia:operar" | "cirurgia:ler" | "uti:escore" | "usuario:gerir";

const MATRIZ: Record<Perfil, Permissao[]> = {
  ADMIN: ["cidadao:ler", "cidadao:escrever", "cidadao:excluir", "vacina:registrar", "integracao:ver", "agenda:ler", "agenda:escrever", "prontuario:ler", "prontuario:escrever", "estoque:ler", "estoque:escrever", "faturamento:gerar", "internacao:gerir", "internacao:ler", "vigilancia:notificar", "vigilancia:ler", "lab:solicitar", "lab:processar", "lab:ler", "fila:emitir", "fila:chamar", "fila:ver", "regulacao:solicitar", "regulacao:regular", "regulacao:ler", "prescricao:escrever", "evolucao:escrever", "dose:administrar", "cirurgia:agendar", "cirurgia:operar", "cirurgia:ler", "uti:escore", "usuario:gerir"],
  MEDICO: ["cidadao:ler", "cidadao:escrever", "vacina:registrar", "agenda:ler", "prontuario:ler", "prontuario:escrever", "internacao:gerir", "internacao:ler", "vigilancia:notificar", "vigilancia:ler", "lab:solicitar", "lab:ler", "fila:chamar", "fila:ver", "regulacao:solicitar", "regulacao:regular", "regulacao:ler", "prescricao:escrever", "evolucao:escrever", "dose:administrar", "cirurgia:agendar", "cirurgia:operar", "cirurgia:ler", "uti:escore"],
  ENFERMEIRO: ["cidadao:ler", "cidadao:escrever", "vacina:registrar", "agenda:ler", "prontuario:ler", "prontuario:escrever", "internacao:ler", "vigilancia:notificar", "vigilancia:ler", "lab:solicitar", "lab:processar", "lab:ler", "fila:chamar", "fila:ver", "regulacao:solicitar", "regulacao:ler", "evolucao:escrever", "dose:administrar", "cirurgia:operar", "cirurgia:ler", "uti:escore"],
  RECEPCAO: ["cidadao:ler", "cidadao:escrever", "agenda:ler", "agenda:escrever", "fila:emitir", "fila:chamar", "fila:ver", "regulacao:solicitar", "regulacao:ler"],
  FATURAMENTO: ["cidadao:ler", "integracao:ver", "faturamento:gerar", "internacao:ler", "vigilancia:ler", "regulacao:regular", "regulacao:ler", "cirurgia:ler"],
  FARMACEUTICO: ["cidadao:ler", "estoque:ler", "estoque:escrever"],
};

export class AcessoNegado extends Error {
  constructor(p: Permissao) {
    super(`Acesso negado: ${p}`);
    this.name = "AcessoNegado";
  }
}

export function pode(perfil: Perfil, p: Permissao): boolean {
  return MATRIZ[perfil].includes(p);
}

export function exigir(perfil: Perfil, p: Permissao): void {
  if (!pode(perfil, p)) throw new AcessoNegado(p);
}
