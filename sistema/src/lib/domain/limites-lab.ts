const num = (v: string): number | null => {
  const t = v.trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};

/** Limites numéricos: o script do SIGSS é "mín;máx" (qualquer lado pode faltar); sem script tenta "x a y". Qualitativo ("NÃO REAGENTE") fica sem limite. */
export function limitesLab(texto: string, script: string | null): { minimo: number | null; maximo: number | null } {
  const sc = script?.match(/^\s*([^;]*);([^;]*)\s*$/);
  if (sc) {
    const a = sc[1].trim() === "" ? null : num(sc[1]);
    const b = sc[2].trim() === "" ? null : num(sc[2]);
    if ((sc[1].trim() === "" || a !== null) && (sc[2].trim() === "" || b !== null)) {
      return { minimo: a, maximo: b };
    }
  }
  const tx = texto.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*(?:a|à|-|–)\s*(-?\d+(?:[.,]\d+)?)/i);
  if (tx) return { minimo: num(tx[1]), maximo: num(tx[2]) };
  return { minimo: null, maximo: null };
}
