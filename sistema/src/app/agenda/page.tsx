import Link from "next/link";
import { eq } from "drizzle-orm";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { redirect } from "next/navigation";
import { diaDoAgendamentoPorNumero, listarDia, MODELOS_MDC } from "@/server/agenda";
import { pode } from "@/server/rbac";
import { situacao, transferir } from "./actions";
import { FormBloqueio, FormGerar, FormMarcar } from "./Formularios";
import { filtrarEOrdenar, ORDENS } from "@/lib/domain/agenda-filtros";
import { GradeAgenda, type LinhaAgenda } from "./GradeAgenda";

const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const HH = /^\d{2}:\d{2}$/;
const LISTAR: Record<string, string> = { TODOS: "Todo Agendamento", AGENDADO: "Aguardando chegada", CHEGOU: "Chegou", CONSULTADO: "Consultado", FALTOU: "Faltante" };
const entrada = "border border-[#8aa3bb] bg-white px-1 py-0.5 text-[12px]";
const RISCOS: [string, string, string][] = [["EMERGENCIA", "EMERGÊNCIA", "#d00000"], ["MUITO_URGENTE", "MUITO URGENTE", "#f59e0b"], ["URGENTE", "URGENTE", "#c9a800"], ["POUCO_URGENTE", "POUCO URGENTE", "#2f9e44"], ["NORMAL", "NORMAL", "#3b6fd4"]];

/** Agenda de Atendimento de Consulta, na disposição do SIGSS: filtros, contadores de risco, grade e botões à direita. */
export default async function Agenda({ searchParams }: { searchParams: Promise<{ dia?: string; prof?: string; de?: string; ate?: string; listar?: string; idadeMin?: string; idadeMax?: string; sexo?: string; ordem?: string; numero?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : hoje();
  const de = sp.de && HH.test(sp.de) ? sp.de : "00:00", ate = sp.ate && HH.test(sp.ate) ? sp.ate : "23:59", listar = sp.listar && LISTAR[sp.listar] ? sp.listar : "TODOS";
  const [unidade] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, s.estabelecimentoId));
  const todos = await listarDia(db, comoAtor(s), dia);
  const profissionais = [...new Map(todos.map((x) => [x.h.profissionalId, x.profissional])).entries()];
  const prof = sp.prof && profissionais.some(([id]) => id === sp.prof) ? sp.prof : "";
  const noFiltro = todos.filter((x) => (!prof || x.h.profissionalId === prof) && hora(x.h.inicio) >= de && hora(x.h.inicio) <= ate);
  const todosAg = noFiltro.flatMap((x) => [...(x.agendamento ? [x.agendamento] : []), ...x.encaixes].map((a) => ({ x, a })));
  const marcados = todosAg.filter(({ a }) => listar === "TODOS" || a.a.status === listar).map(({ x, a }) => ({ ...x, agendamento: a }));
  const livres = noFiltro.filter((x) => !x.agendamento && !x.h.bloqueado);
  const bloqueados = noFiltro.filter((x) => x.h.bloqueado && !x.agendamento);
  const contagem = (r: string) => todosAg.filter(({ a }) => a.a.risco === r && a.a.status === "CHEGOU").length;
  const linhasTodas: LinhaAgenda[] = marcados.map((x) => ({ id: x.agendamento!.a.id, cidadaoId: x.agendamento!.a.cidadaoId, hora: hora(x.h.inicio), especializada: x.h.especializada, ficha: x.agendamento!.a.ficha, numero: x.agendamento!.a.numero, nome: x.agendamento!.nome, profissional: x.profissional, status: x.agendamento!.a.status, risco: x.agendamento!.a.risco, preparado: x.agendamento!.preparado, urgencia: x.agendamento!.a.urgencia, demandaImediata: x.agendamento!.a.demandaImediata, encaixe: x.agendamento!.a.encaixe, observacao: x.agendamento!.a.observacao, nascimento: x.agendamento!.nascimento, sexo: x.agendamento!.sexo }));
  const nConsulta = /^\d{1,12}$/.test(sp.numero ?? "") ? Number(sp.numero) : null;
  if (nConsulta) { const diaDoNumero = await diaDoAgendamentoPorNumero(db, comoAtor(s), nConsulta); if (diaDoNumero && diaDoNumero !== dia) redirect(`/agenda?dia=${diaDoNumero}&numero=${nConsulta}`); }
  const linhas = filtrarEOrdenar(nConsulta ? linhasTodas.filter((l) => l.numero === nConsulta) : linhasTodas, dia, sp);
  const escreve = pode(s.perfil, "agenda:escrever");
  return (
    <Shell titulo="Agenda De Atendimento De Consulta">
      <div className="janela">
        <div className="flex gap-1 border-b border-[#9fb6cc] bg-gradient-to-b from-[#dbe8f5] to-[#bfd3e6] px-2 pt-1.5 text-[12px]">
          <span className="border border-b-0 border-[#9fb6cc] bg-white px-3 py-1 font-semibold text-[#2f5b87]">Consulta</span>
          <span className="cursor-not-allowed px-3 py-1 text-[#7c8b99]" title="Marque um paciente na grade e use o botão Atendimento">Atendimento</span>
        </div>
        <form className="grid gap-x-3 gap-y-2 p-3 text-[12px] sm:grid-cols-[1.3fr_auto_auto_1fr_auto]" aria-label="Filtros da agenda">
          <label>Unidade *<select className={`${entrada} mt-0.5 block w-full`} disabled><option>{unidade ? `${unidade.cnes} — ${unidade.nome}` : ""}</option></select></label>
          <label>Data *<input type="date" name="dia" defaultValue={dia} className={`${entrada} mt-0.5 block`} /></label>
          <label>Período<span className="mt-0.5 flex items-center gap-1"><input type="time" name="de" defaultValue={de} className={entrada} /><input type="time" name="ate" defaultValue={ate} className={entrada} /></span></label>
          <label>Listar<select name="listar" defaultValue={listar} className={`${entrada} mt-0.5 block w-full`}>{Object.entries(LISTAR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Idade (anos)<span className="mt-0.5 flex items-center gap-1"><input name="idadeMin" type="number" min={0} max={130} defaultValue={sp.idadeMin ?? ""} aria-label="Idade mínima" className={`${entrada} w-16`} />a<input name="idadeMax" type="number" min={0} max={130} defaultValue={sp.idadeMax ?? ""} aria-label="Idade máxima" className={`${entrada} w-16`} /></span></label>
          <label>Sexo<select name="sexo" defaultValue={sp.sexo ?? ""} className={`${entrada} mt-0.5 block w-full`}><option value="">Ambos</option><option value="M">Masculino</option><option value="F">Feminino</option></select></label>
          <label>Ordenar por<select name="ordem" defaultValue={sp.ordem ?? "HORA"} className={`${entrada} mt-0.5 block w-full`}>{Object.entries(ORDENS).map(([k2, v]) => <option key={k2} value={k2}>{v}</option>)}</select></label>
          <label>Nº da consulta<input name="numero" inputMode="numeric" defaultValue={sp.numero ?? ""} className={`${entrada} mt-0.5 block w-full`} /></label>
          <span />
          <label className="sm:col-span-2">Profissional *<select name="prof" defaultValue={prof} className={`${entrada} mt-0.5 block w-full`}><option value="">...</option>{profissionais.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
          <span className="sm:col-span-2" />
          <button className="self-end border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-[12px] text-white">Buscar</button>
        </form>
        <div className="flex flex-wrap items-center gap-4 border-t border-hairline px-3 py-1.5 text-[12px] font-bold" aria-label="Aguardando por risco">
          {RISCOS.map(([k, nome, cor]) => <span key={k} style={{ color: cor }}>{nome}({contagem(k)})</span>)}
          <span className="ml-auto flex items-center gap-2 font-normal text-[12px]"><Link className="text-accent" href={`/agenda?dia=${new Date(new Date(`${dia}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10)}`}>◀ dia anterior</Link><Link className="text-accent" href="/agenda">Hoje</Link><Link className="text-accent" href={`/agenda?dia=${new Date(new Date(`${dia}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10)}`}>próximo dia ▶</Link></span>
        </div>
        {prof && <details className="relative px-3 pt-2 text-[12px]"><summary className="inline-block cursor-pointer border border-[#9fb6cc] bg-gradient-to-b from-white to-[#dde8f3] px-3 py-0.5">🖨 MDC ▾</summary><ul className="absolute z-10 mt-1 w-56 border border-[#9fb6cc] bg-white shadow">{(["1", "2", "3", "branco"] as const).map((m) => <li key={m}><a className="block px-2 py-1 hover:bg-[#cfe3f7]" target="_blank" rel="noreferrer" href={`/imprimir/mdc?${new URLSearchParams({ dia, prof, modelo: m, de, ate })}`}>{MODELOS_MDC[m]}</a></li>)}</ul></details>}
        <div className="p-3"><GradeAgenda linhas={linhas} podeEscrever={escreve} situacao={situacao} /></div>
      </div>
      {escreve && (
        <details className="janela mt-3">
          <summary className="janela-titulo cursor-pointer">Marcar consulta nos horários livres ({livres.length}) · transferir · gerar horários</summary>
          <div className="space-y-3 p-3 text-[13px]">
            <FormGerar dia={dia} />
            {escreve && <div className="my-3 rounded-xl bg-black/[.04] p-3"><p className="mb-2 text-[13px] font-semibold">Bloquear ou liberar horários do dia</p><FormBloqueio dia={dia} profissionais={profissionais.map(([id, nome]) => [id, nome] as [string, string])} />{bloqueados.length > 0 && <p className="mt-2 text-[12px] text-muted">{bloqueados.length} horário(s) bloqueado(s) neste filtro: {[...new Set(bloqueados.map((b) => b.h.motivoBloqueio ?? "sem motivo"))].join("; ")}.</p>}</div>}
            <ul className="divide-y divide-hairline">{livres.map(({ h, profissional }) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5"><span><b className="tabular-nums">{hora(h.inicio)}</b> <span className="text-muted">{profissional} · {h.duracaoMin} min</span></span><FormMarcar horarioId={h.id} /></li>))}</ul>
            {noFiltro.some((x) => x.agendamento) && (
              <details><summary className="cursor-pointer font-semibold">Encaixe em horário ocupado (além da vaga)</summary>
                <ul className="divide-y divide-hairline">{noFiltro.filter((x) => x.agendamento).map(({ h, profissional, agendamento: ag }) => (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5"><span><b className="tabular-nums">{hora(h.inicio)}</b> <span className="text-muted">{profissional} · ocupado por {ag!.nome}</span></span><FormMarcar horarioId={h.id} encaixe /></li>))}</ul></details>)}
            {marcados.some((x) => x.agendamento?.a.status === "AGENDADO") && livres.length > 0 && (
              <div><p className="mb-1 font-semibold">Transferir agendamento para outro horário</p>
                <ul className="space-y-1">{marcados.filter((x) => x.agendamento?.a.status === "AGENDADO").map((x) => (
                  <li key={x.agendamento!.a.id}><form action={transferir} className="flex flex-wrap items-center gap-2"><input type="hidden" name="id" value={x.agendamento!.a.id} /><span>{hora(x.h.inicio)} {x.agendamento!.nome}</span>
                    <select name="novoHorarioId" aria-label="Transferir para" className={entrada}>{livres.map((l) => <option key={l.h.id} value={l.h.id}>{hora(l.h.inicio)} · {l.profissional}</option>)}</select><button className="text-accent">Transferir</button></form></li>))}</ul></div>)}
          </div>
        </details>)}
    </Shell>
  );
}
