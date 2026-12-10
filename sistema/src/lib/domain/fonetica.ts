/**
 * Chave fonética simplificada para nomes em português (busca fonética exigida no TR).
 * Normaliza acentos, reduz dígrafos e remove vogais após a primeira letra de cada palavra.
 */
export function normalizarNome(nome: string): string {
  return nome
    .replace(/ç/g, "s")
    .replace(/Ç/g, "S")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const IGNORAR = new Set(["DA", "DE", "DO", "DAS", "DOS", "E"]);

function chavePalavra(p: string): string {
  const s = p
    .replace(/PH/g, "F")
    .replace(/CH|SH/g, "X")
    .replace(/LH/g, "L")
    .replace(/NH/g, "N")
    .replace(/QU/g, "K")
    .replace(/GU(?=[EI])/g, "G")
    .replace(/C(?=[EI])/g, "S")
    .replace(/Ç/g, "S")
    .replace(/C/g, "K")
    .replace(/SS|Z/g, "S")
    .replace(/Y/g, "I")
    .replace(/W/g, "V")
    .replace(/H/g, "")
    .replace(/(.)\1+/g, "$1");
  if (!s) return "";
  return s[0] + s.slice(1).replace(/[AEIOU]/g, "");
}

export function chaveFonetica(nome: string): string {
  return normalizarNome(nome)
    .split(" ")
    .filter((p) => p && !IGNORAR.has(p))
    .map(chavePalavra)
    .filter(Boolean)
    .join(" ");
}
