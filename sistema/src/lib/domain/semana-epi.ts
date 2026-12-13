/**
 * Semana epidemiológica (SE) brasileira: semana de domingo a sábado; a SE 1 é a que contém pelo menos 4 dias do ano, isto é, a que contém 4 de janeiro.
 * Datas no formato AAAA-MM-DD; o cálculo usa UTC ao meio-dia, sem fuso.
 */
const DIA = 86400000;
const t = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
const inicioSE1 = (ano: number) => { const j4 = Date.UTC(ano, 0, 4, 12); return j4 - new Date(j4).getUTCDay() * DIA; };

export function semanaEpidemiologica(iso: string): { ano: number; semana: number } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new Error("Data inválida");
  const d = t(iso);
  let ano = Number(iso.slice(0, 4));
  if (d >= inicioSE1(ano + 1)) ano += 1;
  else if (d < inicioSE1(ano)) ano -= 1;
  return { ano, semana: Math.floor((d - inicioSE1(ano)) / (7 * DIA)) + 1 };
}
/** "SE 49/2026". */
export const rotuloSE = (iso: string) => { const { ano, semana } = semanaEpidemiologica(iso); return `SE ${semana}/${ano}`; };
