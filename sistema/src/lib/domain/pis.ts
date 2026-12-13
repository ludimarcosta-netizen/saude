/** PIS/PASEP: 11 dígitos; o último é o dígito verificador (pesos 3,2,9,8,7,6,5,4,3,2; resto de 11). */
export function pisValido(v: string): boolean {
  if (!/^\d{11}$/.test(v) || /^(\d)\1{10}$/.test(v)) return false;
  const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const soma = pesos.reduce((a, p, i) => a + p * Number(v[i]), 0);
  const dv = 11 - (soma % 11);
  return (dv >= 10 ? 0 : dv) === Number(v[10]);
}
