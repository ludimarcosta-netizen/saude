import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarAtividades, profissionaisDaUnidade, sugestoesProcedimento } from "@/server/atividade-coletiva";
import { pode } from "@/server/rbac";
import { FormAtividade } from "./Formularios";

const th = "border-b border-hairline px-3 py-2", campo = "mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5";
const br = (d: string) => d.split("-").reverse().join("/");
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

/** Procedimentos Coletivos (SIGSS): atividades de grupo da unidade no período, com resumo por procedimento e cadastro de nova atividade. */
export default async function AtividadesColetivas({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string; procedimento?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams, ator = comoAtor(s);
  const r = await listarAtividades(db, ator, sp);
  const escreve = pode(s.perfil, "prontuario:escrever");
  const [profissionais, sugestoes] = escreve ? await Promise.all([profissionaisDaUnidade(db, ator), sugestoesProcedimento(db)]) : [[], []];
  const total = r.resumo.reduce((a, x) => a + x.quantidade, 0);
  return (
    <Shell titulo="Procedimentos Coletivos">
      <div className="janela">
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px]" aria-label="Filtros">
          <label>Data inicial<input type="date" name="de" defaultValue={r.de} className={campo} /></label>
          <label>Data final<input type="date" name="ate" defaultValue={r.ate} className={campo} /></label>
          <label>Procedimento<input name="procedimento" defaultValue={sp.procedimento ?? ""} inputMode="numeric" maxLength={10} className={campo} /></label>
          <button className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
        </form>
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Data</th><th className={th}>Procedimento</th><th className={th}>Responsável</th><th className={th}>Qtde</th><th className={th}>Nominais</th><th className={th}>Obs.</th><th className={th} /></tr></thead>
            <tbody>
              {r.itens.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {r.itens.map(({ a, proc, profissional, nominais }) => (
                <tr key={a.id} className="border-b border-hairline align-top hover:bg-surface-soft/50">
                  <td className="px-1 tabular-nums">{br(a.data)}</td><td className="px-1"><span className="tabular-nums">{a.procedimento}</span> {proc}{a.pse && <span className="ml-1 font-semibold text-accent">PSE</span>}</td><td className="px-1">{profissional}</td>
                  <td className="px-1 tabular-nums">{a.quantidade}</td><td className="px-1 tabular-nums">{nominais || ""}</td><td className="px-1 text-muted">{a.observacao}</td><td className="px-1"><Link className="text-accent" href={`/atividades-coletivas/${a.id}`}>Abrir</Link></td>
                </tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{r.itens.length} atividade(s){r.truncado ? " (mostrando as 500 mais recentes: refine o período)" : ""} · {total} no total</p>
          {r.resumo.length > 0 && (
            <table className="mt-3 w-full max-w-3xl border-collapse text-[12px]"><caption className="mb-1 text-left font-bold">Resumo por procedimento</caption>
              <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Procedimento</th><th className={th}>Atividades</th><th className={th}>Quantidade</th></tr></thead>
              <tbody>{r.resumo.map((x) => <tr key={x.procedimento} className="border-b border-hairline"><td className="px-1">{x.procedimento} {x.nome}</td><td className="px-1 tabular-nums">{x.acoes}</td><td className="px-1 tabular-nums">{x.quantidade}</td></tr>)}</tbody></table>)}
        </div>
      </div>
      {escreve && <details className="janela mt-3"><summary className="janela-titulo cursor-pointer">Novo — registrar atividade coletiva</summary><FormAtividade profissionais={profissionais} sugestoes={sugestoes} hoje={hoje()} padraoProfissional={profissionais.find((x) => x.id === s.usuarioId)?.id ?? ""} /></details>}
    </Shell>
  );
}
