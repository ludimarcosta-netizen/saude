/**
 * Leitor de arquivos de largura fixa da Tabela Unificada SIGTAP.
 * O layout (posições) vem em arquivos *_layout.txt dentro do zip oficial: Coluna,Tamanho,Inicio,Fim,Tipo.
 * Este leitor é genérico e dirigido pelo layout, para não fixar posições de memória.
 */
export interface CampoLayout {
  coluna: string;
  inicio: number; // base 1, inclusivo
  fim: number;
}

export function lerLayout(texto: string): CampoLayout[] {
  return texto
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => {
      const [coluna, , inicio, fim] = l.split(",");
      return { coluna: coluna.trim(), inicio: Number(inicio), fim: Number(fim) };
    });
}

export function lerRegistros(texto: string, layout: CampoLayout[]): Record<string, string>[] {
  return texto
    .split(/\r?\n/)
    .filter((l) => l.length > 0)
    .map((linha) =>
      Object.fromEntries(layout.map((c) => [c.coluna, linha.slice(c.inicio - 1, c.fim).trim()])),
    );
}
