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

/**
 * Chamada de paciente por nome: "Maria, consultório 2." O painel mostra "Maria S."; a voz diria "Maria esse", então a inicial do sobrenome não é falada.
 * Na triagem o destino sempre começa por "Triagem" ("Triagem 1" / "Triagem").
 */
export function falaPaciente(nomePublico: string, local: string, etapa: "CONSULTA" | "TRIAGEM" = "CONSULTA"): string {
  const primeiro = nomePublico.trim().split(/\s+/)[0] ?? "";
  const destino = local.trim();
  const dest = etapa === "TRIAGEM" && !/^triagem/i.test(destino) ? `Triagem ${destino}`.trim() : destino;
  return `${primeiro}, ${dest}.`;
}
