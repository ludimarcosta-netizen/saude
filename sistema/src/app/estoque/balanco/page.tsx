import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { saldo } from "@/server/estoque";

/** Balanço de estoque (SIGSS: Movimentação Estoque → Balanço de estoque): saldo por produto, vencidos e próximo vencimento. */
export default async function Balanco({ searchParams }: { searchParams: Promise<{ q?: string; so?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const norm = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const q = norm((sp.q ?? "").trim());
  const linhas = (await saldo(db, comoAtor(s))).filter((i) => (!q || norm(i.nome).includes(q)) && (sp.so !== "com" || i.total > 0 || i.vencido > 0));
  const th = "border-b border-hairline px-3 py-2";
  return (
    <Shell titulo="Balanço De Estoque">
      <div className="janela">
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px] print:hidden" aria-label="Filtros do balanço">
          <label className="min-w-64 flex-1">Produto<input name="q" defaultValue={sp.q ?? ""} className="mt-0.5 block w-full rounded-lg border border-hairline bg-card px-1.5 py-1 text-[13px]" /></label>
          <label className="flex items-center gap-1"><input type="checkbox" name="so" value="com" defaultChecked={sp.so === "com"} />Só com saldo</label>
          <button className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
        </form>
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Produto</th><th className={th}>Unidade</th><th className={`${th} text-right`}>Saldo</th><th className={`${th} text-right`}>Vencido</th><th className={th}>Próx. vencimento</th></tr></thead>
            <tbody>
              {linhas.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {linhas.map((i) => (
                <tr key={i.produtoId} className="border-b border-hairline hover:bg-surface-soft/50"><td className="px-1 font-medium">{i.nome}{i.controlado && <span className="ml-1 text-[11px] text-bad">controlado</span>}</td><td className="px-1">{i.unidade}</td><td className="px-1 text-right tabular-nums">{i.total}</td><td className={`px-1 text-right tabular-nums ${i.vencido > 0 ? "text-bad" : ""}`}>{i.vencido}</td><td className="px-1 tabular-nums">{i.proxVencimento ? i.proxVencimento.split("-").reverse().join("/") : ""}</td></tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{linhas.length} produto(s)</p>
        </div>
      </div>
    </Shell>
  );
}
