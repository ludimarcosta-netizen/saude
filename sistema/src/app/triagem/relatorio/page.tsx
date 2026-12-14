import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { relatorioTriagem } from "@/server/chegada-triagem";
import { ORDEM_RISCO } from "@/server/fila-integrada";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const NOME: Record<string, string> = { EMERGENCIA: "Emergência", MUITO_URGENTE: "Muito urgente", URGENTE: "Urgente", POUCO_URGENTE: "Pouco urgente", NORMAL: "Normal" };
const th = "border-b border-hairline px-3 py-2", min = (n: number | null) => (n == null ? "" : `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`);

/** Relatório do Acolhimento/Triagem por período: chegadas, triados, faltantes, saídas, espera até a triagem e risco. */
export default async function RelatorioTriagem({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const ate = sp.ate && ISO.test(sp.ate) ? sp.ate : hoje();
  const de = sp.de && ISO.test(sp.de) ? sp.de : new Date(new Date(`${ate}T12:00:00Z`).getTime() - 6 * 86400000).toISOString().slice(0, 10);
  let r: Awaited<ReturnType<typeof relatorioTriagem>> | null = null, erro = "";
  try { r = await relatorioTriagem(db, comoAtor(s), de, ate); } catch (e) { erro = e instanceof Error ? e.message : "Erro"; }
  const br = (d: string) => d.split("-").reverse().join("/");
  return (
    <Shell titulo="Relatório de Acolhimento/Triagem">
      <div className="janela">
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px]" aria-label="Período">
          <label>Data inicial *<input type="date" name="de" defaultValue={de} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <label>Data final *<input type="date" name="ate" defaultValue={ate} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <button className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
          <Link className="ml-auto text-accent" href="/triagem">Voltar ao Acolhimento/Triagem</Link>
        </form>
        {erro && <p role="alert" className="px-3 pb-3 text-bad">{erro}</p>}
        {r && (
          <div className="overflow-x-auto px-3 pb-3">
            <table className="w-full border-collapse text-[12px]">
              <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Dia</th><th className={th}>Chegadas</th><th className={th}>Triados</th><th className={th}>Aguardando</th><th className={th}>Faltantes</th><th className={th}>Saídas</th><th className={th}>Espera média</th><th className={th}>Maior espera</th></tr></thead>
              <tbody>
                {r.dias.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-muted">Nenhum registro</td></tr>}
                {r.dias.map((d) => <tr key={d.dia} className="border-b border-hairline tabular-nums"><td className="px-1">{br(d.dia)}</td><td className="px-1">{d.chegadas}</td><td className="px-1">{d.triados}</td><td className="px-1">{d.aguardando}</td><td className="px-1">{d.faltantes}</td><td className="px-1">{d.saidas}</td><td className="px-1">{min(d.esperaMediaMin)}</td><td className="px-1">{min(d.esperaMaxMin)}</td></tr>)}
                {r.dias.length > 0 && <tr className="bg-[#eef3f8] font-bold tabular-nums"><td className="px-1">Total</td><td className="px-1">{r.total.chegadas}</td><td className="px-1">{r.total.triados}</td><td className="px-1">{r.total.aguardando}</td><td className="px-1">{r.total.faltantes}</td><td className="px-1">{r.total.saidas}</td><td className="px-1">{min(r.total.esperaMediaMin)}</td><td className="px-1">{min(r.total.esperaMaxMin)}</td></tr>}
              </tbody>
            </table>
            <p className="mt-3 flex flex-wrap gap-4 text-[12px]"><b>Classificação de risco dos triados:</b>{ORDEM_RISCO.map((k) => <span key={k}>{NOME[k]}: {r.riscos[k] ?? 0}</span>)}</p>
            <p className="mt-1 text-[11px] text-muted">Espera = da chegada até a primeira triagem do dia (hh:mm). Período máximo de 92 dias.</p>
          </div>)}
      </div>
    </Shell>
  );
}
