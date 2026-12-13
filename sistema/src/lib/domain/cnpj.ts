import { limparDigitos } from "./cpf";

/** Valida CNPJ (14 dígitos, dígitos verificadores). Aceita máscara; rejeita sequências repetidas. */
export function cnpjValido(entrada: string): boolean {
  const d = limparDigitos(entrada);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = base.split("").reduce((a, c, i) => a + Number(c) * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(d.slice(0, 12));
  return d1 === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}
