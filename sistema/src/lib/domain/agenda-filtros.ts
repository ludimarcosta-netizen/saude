/** Filtros avançados e ordenação da agenda do dia (SIGSS: filtrar idade e "Ordenar" por critérios), sobre as linhas já carregadas. */
export const ORDENS = { HORA: "Hora", NOME: "Nome do paciente", PROFISSIONAL: "Profissional", SITUACAO: "Situação", RISCO: "Classificação de risco" } as const;
export type Ordem = keyof typeof ORDENS;
export type LinhaFiltravel = { hora: string; nome: string; profissional: string; status: string; risco: string | null; nascimento: string; sexo: string };

const SITUACAO = ["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU", "CANCELADO"], RISCO = ["EMERGENCIA", "MUITO_URGENTE", "URGENTE", "POUCO_URGENTE", "NORMAL"];

/** Anos completos na data de referência (AAAA-MM-DD). */
export function anosCompletos(nascimento: string, referencia: string): number {
  const n = new Date(`${nascimento}T12:00:00Z`), r = new Date(`${referencia}T12:00:00Z`);
  let a = r.getUTCFullYear() - n.getUTCFullYear();
  if (r.getUTCMonth() < n.getUTCMonth() || (r.getUTCMonth() === n.getUTCMonth() && r.getUTCDate() < n.getUTCDate())) a--;
  return a;
}
const num = (v: string | undefined) => (v !== undefined && /^\d{1,3}$/.test(v) ? Number(v) : undefined);

/** Aplica idade mínima e máxima (em anos, no dia da agenda), sexo e a ordem; empate pela hora e depois pelo nome. Parâmetros inválidos são ignorados. */
export function filtrarEOrdenar<T extends LinhaFiltravel>(linhas: T[], dia: string, p: { idadeMin?: string; idadeMax?: string; sexo?: string; ordem?: string }): T[] {
  const min = num(p.idadeMin), max = num(p.idadeMax), sexo = p.sexo === "M" || p.sexo === "F" ? p.sexo : undefined;
  const ordem: Ordem = p.ordem && p.ordem in ORDENS ? (p.ordem as Ordem) : "HORA";
  const f = linhas.filter((l) => {
    if (sexo && l.sexo !== sexo) return false;
    if (min === undefined && max === undefined) return true;
    const a = anosCompletos(l.nascimento, dia);
    return (min === undefined || a >= min) && (max === undefined || a <= max);
  });
  const chave = (l: T): string | number => ordem === "NOME" ? l.nome.toLowerCase() : ordem === "PROFISSIONAL" ? l.profissional.toLowerCase() : ordem === "SITUACAO" ? SITUACAO.indexOf(l.status) : ordem === "RISCO" ? (l.risco ? RISCO.indexOf(l.risco) : 99) : l.hora;
  return [...f].sort((a, b) => { const x = chave(a), y = chave(b); return (x < y ? -1 : x > y ? 1 : 0) || a.hora.localeCompare(b.hora) || a.nome.localeCompare(b.nome, "pt-BR"); });
}
