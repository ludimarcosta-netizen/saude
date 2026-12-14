import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarFila } from "@/server/fila-internacao";
import { pode } from "@/server/rbac";
import { acao } from "./actions";
import { FormFila } from "./FormFila";

const SIT: Record<string, string> = { AGUARDANDO: "Aguardando Internação", INTERNADO: "Internado", EXCLUIDO: "Excluído" };
const th = "border-b border-hairline px-3 py-2";
const dataBr = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

/** Fila de Internação, como no SIGSS: filtros de datas, situação e paciente; grade com Em Observação, Internar? e Excluir. */
export default async function FilaInternacao({ searchParams }: { searchParams: Promise<{ situacao?: string; de?: string; ate?: string; q?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const itens = await listarFila(db, comoAtor(s), sp);
  const gere = pode(s.perfil, "internacao:gerir");
  return (
    <Shell titulo="Fila De Internação">
      <div className="janela">
        <form className="grid gap-3 p-3 text-[12px] sm:grid-cols-[auto_auto_1fr]" aria-label="Filtros da fila">
          <label>Data inicial<input type="date" name="de" defaultValue={sp.de ?? ""} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <label>Data final<input type="date" name="ate" defaultValue={sp.ate ?? ""} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <label>Situação<select name="situacao" defaultValue={sp.situacao ?? "AGUARDANDO"} className="mt-0.5 block w-full rounded-lg border border-hairline bg-card px-1 py-0.5">{Object.entries(SIT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="sm:col-span-2">Usuário do Serviço<input name="q" defaultValue={sp.q ?? ""} className="mt-0.5 block w-full rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <button className="w-fit self-end rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
        </form>
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Nome</th><th className={th}>Inserido em</th><th className={th}>Observação</th><th className={`${th} text-center`}>Em Observação</th>{gere && <><th className={`${th} text-center`}>Internar?</th><th className={`${th} text-center`}>Excluir</th></>}</tr></thead>
            <tbody>
              {itens.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {itens.map(({ f, nome }) => (
                <tr key={f.id} className="border-b border-hairline hover:bg-surface-soft/50">
                  <td className="px-1 font-medium"><Link className="text-accent" href={`/pacientes/${f.cidadaoId}`}>{nome}</Link></td>
                  <td className="px-1 tabular-nums">{dataBr(f.criadoEm)}</td>
                  <td className="px-1 text-muted">{f.observacao}</td>
                  <td className="px-1 text-center">{f.situacao === "AGUARDANDO" && gere ? <form action={acao}><input type="hidden" name="id" value={f.id} /><button name="acao" value="observacao" className="text-accent">{f.emObservacao ? "Sim" : "Não"}</button></form> : f.emObservacao ? "Sim" : "Não"}</td>
                  {gere && <><td className="px-1 text-center">{f.situacao === "AGUARDANDO" && <form action={acao}><input type="hidden" name="id" value={f.id} /><button name="acao" value="internar" className="text-accent">Internar</button></form>}</td>
                    <td className="px-1 text-center">{f.situacao === "AGUARDANDO" && <form action={acao}><input type="hidden" name="id" value={f.id} /><button name="acao" value="excluir" className="text-bad">Excluir</button></form>}</td></>}
                </tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{itens.length} registro(s)</p>
        </div>
      </div>
      {gere && <details className="janela mt-3"><summary className="janela-titulo cursor-pointer">Incluir paciente na fila</summary><FormFila /></details>}
    </Shell>
  );
}
