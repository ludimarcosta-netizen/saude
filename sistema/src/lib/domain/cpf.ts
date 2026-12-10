/** Valida CPF (11 dígitos, dígitos verificadores). Aceita máscara. */
export function limparDigitos(v: string): string {
  return v.replace(/\D/g, "");
}

export function cpfValido(entrada: string): boolean {
  const cpf = limparDigitos(entrada);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (base: string, pesoInicial: number): number => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(cpf.slice(0, 9), 10) === Number(cpf[9]) && dv(cpf.slice(0, 10), 11) === Number(cpf[10]);
}
