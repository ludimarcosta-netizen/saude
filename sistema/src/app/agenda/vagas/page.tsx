import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { vagasIntegradas } from "@/server/agenda";
import { exigir } from "@/server/rbac";

export const dynamic = "force-dynamic";
const entrada = "rounded-lg border border-hairline bg-card bg-white px-1 py-0.5 text-[12px]";
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const br = (d: string) => d.split("-").reverse().join("/");

/** Agenda Integrada (SIGSS): vagas de consulta de todas as unidades, por profissional e dia. Só contagens, sem dado de paciente. */
export default async function AgendaIntegrada({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "agenda:ler");
  const q = await searchParams;
  const de = q.de && /^\d{4}-\d{2}-\d{2}$/.test(q.de) ? q.de : hoje();
  const ate = q.ate && /^\d{4}-\d{2}-\d{2}$/.test(q.ate) ? q.ate : new Date(Date.parse(de) + 6 * 86400000).toISOString().slice(0, 10);
  const unidades = await db.select({ id: estabelecimento.id, nome: estabelecimento.nome }).from(estabelecimento).orderBy(estabelecimento.nome);
  let linhas: Awaited<ReturnType<typeof vagasIntegradas>> = [], erro = "";
  try { linhas = await vagasIntegradas(db, comoAtor(s), { de, ate, estabelecimentoId: q.unidade, cbo: q.cbo, somenteComVagas: q.vagas === "1" }); }
  catch (e) { erro = e && typeof e === "object" && "issues" in e ? (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") : e instanceof Error ? e.message : "Erro"; }
  return (
    <Shell titulo="Agenda Integrada">
      <div className="janela">
        <form className="grid gap-x-3 gap-y-2 p-3 text-[12px] sm:grid-cols-[1.3fr_auto_auto_auto_auto_auto]" aria-label="Filtros">
          <label>Unidade de destino<select name="unidade" defaultValue={q.unidade ?? ""} className={`${entrada} mt-0.5 block w-full`}><option value="">Todas</option>{unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
          <label>De<input type="date" name="de" defaultValue={de} className={`${entrada} mt-0.5 block`} /></label>
          <label>Até<input type="date" name="ate" defaultValue={ate} className={`${entrada} mt-0.5 block`} /></label>
          <label>CBO<input name="cbo" inputMode="numeric" maxLength={6} defaultValue={q.cbo ?? ""} className={`${entrada} mt-0.5 block w-24`} /></label>
          <label className="flex items-end gap-1 pb-1"><input type="checkbox" name="vagas" value="1" defaultChecked={q.vagas === "1"} />Somente com vagas</label>
          <button className="self-end rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Filtrar</button>
        </form>
        {erro && <p role="alert" className="px-3 pb-2 text-[13px] text-bad">{erro}</p>}
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className="border-b border-hairline px-3 py-2">Data</th><th className="border-b border-hairline px-3 py-2">Unidade</th><th className="border-b border-hairline px-3 py-2">Profissional</th><th className="border-b border-hairline px-3 py-2">CBO</th><th className="border-b border-hairline px-3 py-2 text-right">Horários</th><th className="border-b border-hairline px-3 py-2 text-right">Ocupados</th><th className="border-b border-hairline px-3 py-2 text-right">Vagas livres</th><th className="border-b border-hairline px-3 py-2" /></tr></thead>
            <tbody>
              {linhas.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {linhas.map((l) => (
                <tr key={`${l.dia}${l.profissionalId}${l.estabelecimentoId}`} className="border-b border-hairline"><td className="px-1 tabular-nums">{br(l.dia)}</td><td className="px-1">{l.unidade}</td><td className="px-1">{l.profissional}</td><td className="px-1">{l.cbo ?? "—"}</td><td className="px-1 text-right tabular-nums">{l.total}</td><td className="px-1 text-right tabular-nums">{l.ocupadas}</td><td className={`px-1 text-right font-semibold tabular-nums ${l.livres > 0 ? "text-ok" : "text-muted"}`}>{l.livres}</td><td className="px-1">{l.livres > 0 && <Link className="text-accent" href={`/agenda/vagas/agendar?unidade=${l.estabelecimentoId}&prof=${l.profissionalId}&dia=${l.dia}`}>Agendar</Link>}</td></tr>))}
            </tbody>
          </table>
          {linhas.length === 1000 && <p className="mt-2 text-[12px] text-muted">Mostrando as 1.000 primeiras linhas: refine os filtros.</p>}
        </div>
      </div>
    </Shell>
  );
}
