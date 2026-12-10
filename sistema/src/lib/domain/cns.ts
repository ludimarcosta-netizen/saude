import { limparDigitos } from "./cpf";

/**
 * Valida o Cartão Nacional de Saúde (15 dígitos).
 * Definitivo (inicia em 1 ou 2): derivado do PIS; provisório (7, 8, 9): soma ponderada múltipla de 11.
 */
export function cnsValido(entrada: string): boolean {
  const cns = limparDigitos(entrada);
  if (cns.length !== 15) return false;
  const primeiro = cns[0];
  if (primeiro === "1" || primeiro === "2") return cnsDefinitivoValido(cns);
  if (primeiro === "7" || primeiro === "8" || primeiro === "9") return somaPonderada(cns, 15) % 11 === 0;
  return false;
}

function somaPonderada(digitos: string, tamanho: number): number {
  let soma = 0;
  for (let i = 0; i < tamanho; i++) soma += Number(digitos[i]) * (15 - i);
  return soma;
}

function cnsDefinitivoValido(cns: string): boolean {
  const pis = cns.slice(0, 11);
  let soma = somaPonderada(pis, 11);
  let resto = soma % 11;
  let dv = resto === 0 ? 0 : 11 - resto;
  let esperado: string;
  if (dv === 10) {
    soma += 2;
    resto = soma % 11;
    dv = resto === 0 ? 0 : 11 - resto;
    esperado = `${pis}001${dv}`;
  } else {
    esperado = `${pis}000${dv}`;
  }
  return esperado === cns;
}
