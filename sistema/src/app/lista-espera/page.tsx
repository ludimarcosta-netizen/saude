import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarEspera, SITUACOES, TIPOS } from "@/server/lista-espera";
import { pode } from "@/server/rbac";
import { AcaoEspera, FormEspera } from "./Formularios";

const th = "border-b border-hairline px-3 py-2";
const dataBr = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const campo = "mt-0.5 block w-full rounded-lg border border-hairline bg-card bg-white px-1 py-0.5";

/** Lista de Espera, como no SIGSS: filtros (protocolo, tipo, situação, usuário, CBO, datas), grade com posição na lista e ações de agendar, finalizar e excluir com justificativa. */
export default async function ListaEspera({ searchParams }: { searchParams: Promise<{ protocolo?: string; tipo?: string; situacao?: string; q?: string; cbo?: string; de?: string; ate?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const itens = await listarEspera(db, comoAtor(s), sp);
  const regula = pode(s.perfil, "regulacao:regular"), solicita = pode(s.perfil, "regulacao:solicitar");
  return (
    <Shell titulo="Lista De Espera">
      <div className="janela">
        <form className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Filtros da lista de espera">
          <label>Protocolo<input name="protocolo" inputMode="numeric" defaultValue={sp.protocolo ?? ""} className={campo} /></label>
          <label>Tipo<select name="tipo" defaultValue={sp.tipo ?? ""} className={campo}><option value="">Todos</option>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Situação<select name="situacao" defaultValue={sp.situacao ?? "ESP"} className={campo}>{Object.entries(SITUACOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>CBO (Especialidade)<input name="cbo" inputMode="numeric" maxLength={6} defaultValue={sp.cbo ?? ""} className={campo} /></label>
          <label className="sm:col-span-2">Usuário do Serviço<input name="q" defaultValue={sp.q ?? ""} className={`${campo}`} /></label>
          <label>Entrada na lista — inicial<input type="date" name="de" defaultValue={sp.de ?? ""} className={campo} /></label>
          <label>Entrada na lista — final<input type="date" name="ate" defaultValue={sp.ate ?? ""} className={campo} /></label>
          <button className="w-fit self-end rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
          <a className="w-fit self-end rounded-lg border border-hairline bg-card bg-white px-4 py-1" target="_blank" rel="noreferrer" href={`/imprimir/lista-espera?${new URLSearchParams(Object.entries(sp).filter((kv): kv is [string, string] => !!kv[1])).toString()}`}>Imprimir</a>
        </form>
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Protocolo</th><th className={th}>Tipo</th><th className={th}>Nome</th><th className={th}>Especialidade / procedimento</th><th className={th}>Gravidade</th><th className={th}>Entrada</th><th className={th}>Posição</th><th className={th}>Situação</th>{regula && <th className={th}>Ações</th>}</tr></thead>
            <tbody>
              {itens.length === 0 && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {itens.map(({ e, nome, posicao }) => (
                <tr key={e.id} className="border-b border-hairline align-top hover:bg-surface-soft/50">
                  <td className="px-1 tabular-nums">{e.protocolo}</td><td className="px-1">{e.tipo}</td><td className="px-1 font-medium">{nome} <a className="text-[11px] text-accent" href={`/pacientes/${e.cidadaoId}/interacoes?lista=${e.id}`}>Interações</a></td>
                  <td className="px-1">{[e.cboNome ?? e.cbo, e.procedimento].filter(Boolean).join(" · ")}{e.dataProvavel && <span className="block text-muted">prov. {e.dataProvavel.split("-").reverse().join("/")}</span>}</td>
                  <td className="px-1 text-center">{e.gravidade}</td><td className="px-1 tabular-nums">{dataBr(e.criadoEm)}</td><td className="px-1 text-center">{posicao ?? ""}</td>
                  <td className="px-1">{SITUACOES[e.situacao as keyof typeof SITUACOES] ?? e.situacao}{e.motivoEncerramento && <span className="block text-muted">{e.motivoEncerramento}</span>}</td>
                  {regula && <td className="px-1"><AcaoEspera id={e.id} situacao={e.situacao} /></td>}
                </tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{itens.length} registro(s)</p>
        </div>
      </div>
      {solicita && <details className="janela mt-3"><summary className="janela-titulo cursor-pointer">Novo — incluir na lista de espera</summary><FormEspera /></details>}
    </Shell>
  );
}
