import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { SITUACOES, TIPOS_FILA, executoresDaUnidade, listarFilas, listarSolicitacoes, nomesProcedimentos } from "@/server/recepcao";
import { pode } from "@/server/rbac";
import { linha } from "./actions";
import { FormSolicitacao } from "./Formularios";

export const dynamic = "force-dynamic";
const th = "border border-[#b9cadb] px-1", campo = "mt-0.5 block border border-[#8aa3bb] px-1 py-0.5";
const mini = "border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-2 py-0.5 text-[11px] text-white";
const br = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
const hora = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(11, 16);
const dia = (d: Date) => br(new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10));
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const cor: Record<string, string> = { SOLICITADO: "text-[#7a5a00]", AGENDADO: "text-accent", AGUARDANDO: "font-semibold text-bad", ATENDIDO: "text-ok", ENCERRADO: "text-muted" };

type SP = { de?: string; ate?: string; por?: string; tipo?: string; filaId?: string; situacao?: string; erro?: string };

/** Recepção (SIGSS): solicitações de serviço por fila da unidade, com agendamento, chegada, chamado e histórico. */
export default async function Recepcao({ searchParams }: { searchParams: Promise<SP> }) {
  const s = await exigirSessao();
  const sp = await searchParams, ator = comoAtor(s);
  const escreve = pode(s.perfil, "agenda:escrever"), chama = pode(s.perfil, "fila:chamar");
  const [filas, r] = await Promise.all([listarFilas(db, ator), listarSolicitacoes(db, ator, { ...sp, por: sp.por === "agendamento" ? "agendamento" : "solicitacao" }).catch((e: Error) => ({ erro: e.message }))]);
  const nomes = escreve ? await nomesProcedimentos(db, filas.flatMap((f) => f.procedimentos)) : {};
  const executores = escreve ? await executoresDaUnidade(db, ator) : [];
  const qs = new URLSearchParams(Object.entries({ de: sp.de, ate: sp.ate, por: sp.por, tipo: sp.tipo, filaId: sp.filaId, situacao: sp.situacao }).filter(([, v]) => v) as [string, string][]).toString();
  const volta = `/recepcao${qs ? `?${qs}` : ""}`;
  const erro = sp.erro ?? ("erro" in r ? r.erro : "");
  return (
    <Shell titulo="Recepção">
      <div className="janela">
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px]" aria-label="Filtros">
          <label>Filtrar por<select name="por" defaultValue={sp.por ?? "solicitacao"} className={campo}><option value="solicitacao">Data da solicitação</option><option value="agendamento">Data do agendamento</option></select></label>
          <label>Inicial<input type="date" name="de" defaultValue={"erro" in r ? hoje() : r.de} className={campo} /></label>
          <label>Final<input type="date" name="ate" defaultValue={"erro" in r ? hoje() : r.ate} className={campo} /></label>
          <label>Tipo de fila<select name="tipo" defaultValue={sp.tipo ?? ""} className={campo}><option value="">Todos</option>{Object.entries(TIPOS_FILA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Fila<select name="filaId" defaultValue={sp.filaId ?? ""} className={campo}><option value="">Todas</option>{filas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
          <label>Situação<select name="situacao" defaultValue={sp.situacao ?? ""} className={campo}><option value="">Todas</option>{Object.entries(SITUACOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button className="border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-white">Buscar</button>
          <a className="border border-[#9fb6cc] bg-white px-4 py-1" target="_blank" rel="noreferrer" href={`/imprimir/recepcao${qs ? `?${qs}` : ""}`}>Imprimir</a>
        </form>
        {erro && <p role="alert" className="px-3 pb-2 text-[12px] text-bad">{erro}</p>}
        {!("erro" in r) && (
          <div className="overflow-x-auto px-3 pb-3">
            <table className="w-full border-collapse text-[12px]">
              <thead><tr className="bg-gradient-to-b from-[#f4f8fc] to-[#d5e2ef] text-left"><th className={th}>Solicitação</th><th className={th}>Paciente</th><th className={th}>Fila / procedimento</th><th className={th}>Agendamento</th><th className={th}>Situação</th><th className={th}>Ações</th></tr></thead>
              <tbody>
                {r.itens.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">Nenhuma solicitação no período</td></tr>}
                {r.itens.map(({ s: x, fila, cor: c, paciente, proc }) => {
                  const aberta = x.situacao === "SOLICITADO" || x.situacao === "AGENDADO";
                  const f = (acao: string, rotulo: string, extra?: React.ReactNode) => (
                    <form action={linha} className="inline-flex items-center gap-1"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="volta" value={volta} /><input type="hidden" name="acao" value={acao} />{extra}<button className={mini}>{rotulo}</button></form>);
                  return (
                    <tr key={x.id} className="border-b border-[#dfe8f1] align-top hover:bg-[#f2f7fc]">
                      <td className="px-1 tabular-nums">{dia(x.solicitadoEm)} {hora(x.solicitadoEm)}</td>
                      <td className="px-1"><Link href={`/pacientes/${x.cidadaoId}`} className="text-accent underline">{paciente}</Link></td>
                      <td className="px-1"><span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: c ?? "#8aa3bb" }} />{fila}{x.procedimento && <div className="text-muted"><span className="tabular-nums">{x.procedimento}</span> {proc}</div>}</td>
                      <td className="px-1 tabular-nums">{br(x.agendamentoData)} {x.agendamentoHora}</td>
                      <td className={`px-1 ${cor[x.situacao] ?? ""}`}>{SITUACOES[x.situacao as keyof typeof SITUACOES]}{x.chamadaLocal && x.situacao === "AGUARDANDO" && <div className="text-[11px]">chamado: {x.chamadaLocal}</div>}</td>
                      <td className="px-1"><div className="flex flex-wrap items-center gap-1">
                        <Link href={`/recepcao/${x.id}`} className="text-accent underline">Histórico</Link>
                        {escreve && aberta && f("agendar", x.situacao === "AGENDADO" ? "Reagendar" : "Agendar", <><input type="date" name="data" min={hoje()} required aria-label="Data" className="border border-[#8aa3bb] px-0.5 text-[11px]" /><input type="time" name="hora" required aria-label="Hora" className="border border-[#8aa3bb] px-0.5 text-[11px]" /></>)}
                        {escreve && aberta && f("chegou", "Chegou")}
                        {chama && x.situacao === "AGUARDANDO" && f("chamar", "Chamar", <input name="local" required maxLength={30} placeholder="Sala" aria-label="Local" className="w-16 border border-[#8aa3bb] px-0.5 text-[11px]" />)}
                        {escreve && (aberta || x.situacao === "AGUARDANDO") && f("atendido", "Atendido", x.procedimento ? <select name="executor" aria-label="Profissional executor" defaultValue="" className="max-w-28 border border-[#8aa3bb] px-0.5 text-[11px]"><option value="">Eu</option>{executores.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select> : undefined)}
                        {escreve && x.situacao === "AGUARDANDO" && f("cancelar-chegada", "Cancelar chegada")}
                        {escreve && x.situacao === "AGUARDANDO" && f("evadiu", "Evadiu")}
                        {escreve && (aberta || x.situacao === "AGUARDANDO") && f("encerrar", "Encerrar", <input name="motivo" required minLength={3} maxLength={500} placeholder="Motivo" aria-label="Motivo" className="w-24 border border-[#8aa3bb] px-0.5 text-[11px]" />)}
                        {escreve && aberta && f("excluir", "Excluir")}
                      </div></td>
                    </tr>);
                })}
              </tbody>
            </table>
            <p className="mt-1 text-right text-[11px] text-muted">{r.itens.length} solicitação(ões){r.truncado ? " (mostrando as 500 mais recentes: refine o período)" : ""}{r.resumo.length > 0 && " · " + r.resumo.map((x) => `${SITUACOES[x.situacao as keyof typeof SITUACOES]}: ${x.n}`).join(" · ")}</p>
          </div>
        )}
      </div>
      {escreve && <details className="janela mt-3"><summary className="janela-titulo cursor-pointer">Novo — registrar solicitação</summary>
        {filas.some((f) => f.ativo) ? <FormSolicitacao filas={filas.filter((f) => f.ativo).map((f) => ({ id: f.id, nome: f.nome, tipo: f.tipo, procedimentos: f.procedimentos }))} nomes={nomes} hoje={hoje()} /> : <p className="p-3 text-[12px] text-muted">Nenhuma fila ativa. Cadastre em <Link href="/recepcao/filas" className="text-accent underline">Cadastro de Fila</Link>.</p>}
      </details>}
    </Shell>
  );
}
