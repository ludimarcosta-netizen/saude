/** Texto falado das chamadas dos painéis: a senha por extenso (letra e dígitos separados por pausas) para a voz sintética não embaralhar "N002". */
const LETRAS: Record<string, string> = { A: "a", B: "bê", C: "cê", D: "dê", E: "é", F: "efe", G: "gê", H: "agá", I: "i", J: "jota", K: "cá", L: "ele", M: "eme", N: "ene", O: "ó", P: "pê", Q: "quê", R: "erre", S: "esse", T: "tê", U: "u", V: "vê", W: "dáblio", X: "xis", Y: "ípsilon", Z: "zê" };
const DIGITOS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];

/** "N002" → "ene, zero, zero, dois". Caractere desconhecido é mantido como está. */
export function senhaPorExtenso(senha: string): string {
  return [...senha.trim().toUpperCase()].map((c) => (/\d/.test(c) ? DIGITOS[Number(c)] : LETRAS[c] ?? c)).join(", ");
}

/** "Senha ene, zero, zero, dois. Guichê um." (guichê de um dígito vira palavra; número maior ou nome segue como está). */
export function falaSenha(senha: string, guiche: string): string {
  const g = guiche.trim();
  return `Senha ${senhaPorExtenso(senha)}. Guichê ${/^\d$/.test(g) ? DIGITOS[Number(g)] : g}.`;
}
