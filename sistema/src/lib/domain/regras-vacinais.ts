/** Regras vacinais do SIGSS (tb_pni_regra_vacinal), avaliadas como AVISOS (não bloqueiam o registro) e como aprazamento automático. Funções puras. */
export type Idade = { anos: number; meses: number; dias: number };
export type Faixa = { iniAnos: number; iniMeses: number; iniDias: number; fimAnos: number; fimMeses: number; fimDias: number };
export type Regra = { dose: string; faixa: Faixa | null; diasAprazamento: number | null; doseAprazamento: string | null; minDiasDoseAnterior: number | null };

/** Idade completa em anos, meses e dias na data de referência (AAAA-MM-DD). O aniversário mensal que cai em dia inexistente (ex.: 31 em fevereiro) vale o último dia do mês. */
export function idadeCompleta(nascimento: string, referencia: string): Idade {
  const [ny, nm, nd] = nascimento.split("-").map(Number), ref = Date.UTC(...(referencia.split("-").map(Number) as [number, number, number]).map((v, i) => (i === 1 ? v - 1 : v)) as [number, number, number]);
  const ancora = (m: number) => { const t = nm - 1 + m, ano = ny + Math.floor(t / 12), mes = ((t % 12) + 12) % 12; return Date.UTC(ano, mes, Math.min(nd, new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate())); };
  const [ry, rm] = referencia.split("-").map(Number);
  let m = (ry - ny) * 12 + (rm - nm);
  while (m > 0 && ancora(m) > ref) m--;
  return { anos: Math.floor(m / 12), meses: m % 12, dias: Math.round((ref - ancora(m)) / 86400000) };
}
const chave = (a: number, m: number, d: number) => a * 10000 + m * 100 + d;
/** Idade entre o início e o fim da faixa, ambos inclusivos. */
export function dentroDaFaixa(idade: Idade, f: Faixa): boolean {
  const v = chave(idade.anos, idade.meses, idade.dias);
  return v >= chave(f.iniAnos, f.iniMeses, f.iniDias) && v <= chave(f.fimAnos, f.fimMeses, f.fimDias);
}
const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400000);
const somar = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

export type EntradaRegras = {
  dose: string; aplicadaEm: string; nascimento: string;
  /** Regras do imunobiológico (de todas as doses); vazio = sem regra cadastrada (nada a avisar). */
  regras: Regra[];
  /** Doses já aplicadas ao paciente do MESMO imunobiológico, antes da data (qualquer ordem). */
  anterioresMesmoImuno: string[];
  /** Doses de imunobiológicos incompatíveis já aplicadas: nome, data e intervalo mínimo em dias. */
  incompativeis: { nome: string; aplicadaEm: string; minDias: number }[];
};

/** Avisos e aprazamento sugerido. Sem regra para o imunobiológico: nenhum aviso. */
export function avaliarRegras(e: EntradaRegras): { avisos: string[]; aprazamento: { data: string; dose: string | null } | null } {
  const avisos: string[] = [];
  let aprazamento: { data: string; dose: string | null } | null = null;
  const idade = idadeCompleta(e.nascimento, e.aplicadaEm);
  if (e.regras.length) {
    const daDose = e.regras.filter((r) => r.dose === e.dose);
    if (!daDose.length) avisos.push(`A dose ${e.dose} não está prevista para este imunobiológico nas regras vacinais`);
    else {
      const validas = daDose.filter((r) => !r.faixa || dentroDaFaixa(idade, r.faixa));
      if (!validas.length) avisos.push(`A idade do paciente (${idade.anos} a ${idade.meses} m ${idade.dias} d) está fora da faixa prevista para a dose ${e.dose}`);
      else {
        const anterior = [...e.anterioresMesmoImuno].filter((d) => d < e.aplicadaEm).sort().pop();
        const min = Math.max(0, ...validas.map((r) => r.minDiasDoseAnterior ?? 0));
        if (anterior && min > 0) { const d = dias(anterior, e.aplicadaEm); if (d < min) avisos.push(`Intervalo de ${d} dia(s) desde a dose anterior (${anterior.split("-").reverse().join("/")}); o mínimo é ${min}`); }
        const apr = validas.find((r) => r.diasAprazamento && r.diasAprazamento > 0);
        if (apr) aprazamento = { data: somar(e.aplicadaEm, apr.diasAprazamento!), dose: apr.doseAprazamento };
      }
    }
  }
  for (const i of e.incompativeis) {
    const d = dias(i.aplicadaEm, e.aplicadaEm);
    if (d >= 0 && d < i.minDias) avisos.push(`Incompatível com ${i.nome} aplicada há ${d} dia(s); o intervalo mínimo é ${i.minDias}`);
  }
  return { avisos, aprazamento };
}
