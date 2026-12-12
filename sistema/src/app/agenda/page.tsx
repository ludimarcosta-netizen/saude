import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarDia } from "@/server/agenda";
import { pode } from "@/server/rbac";
import { situacao, transferir } from "./actions";
import { FormGerar, FormMarcar } from "./Formularios";

const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const somar = (dia: string, n: number) => new Date(new Date(`${dia}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

export default async function Agenda({ searchParams }: { searchParams: Promise<{ dia?: string; prof?: string }> }) {
  const s = await exigirSessao();
  const q = (await searchParams).dia;
  const dia = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : hoje();
  const prof = (await searchParams).prof;
  const todos = await listarDia(db, comoAtor(s), dia);
  const profissionais = [...new Map(todos.map((x) => [x.h.profissionalId, x.profissional])).entries()];
  const itens = prof ? todos.filter((x) => x.h.profissionalId === prof) : todos;
  const contagem = (r: string) => itens.filter((x) => x.agendamento?.a.risco === r && x.agendamento.a.status === "CHEGOU").length;
  const escreve = pode(s.perfil, "agenda:escrever");
  return (
    <Shell titulo="Agenda">
      <div className="mb-4 flex items-center gap-2 text-[14px]">
        <Link className="rounded-full bg-black/5 px-3 py-1.5" href={`/agenda?dia=${somar(dia, -1)}`}>←</Link>
        <b className="px-2 text-[17px]">{dia.split("-").reverse().join("/")}</b>
        <Link className="rounded-full bg-black/5 px-3 py-1.5" href={`/agenda?dia=${somar(dia, 1)}`}>→</Link>
        <Link className="ml-2 text-accent" href="/agenda">Hoje</Link>
        {profissionais.length > 1 && <span className="ml-4 flex flex-wrap gap-1">{[["", "Todos"] as const, ...profissionais].map(([id, nome]) => <Link key={id} href={`/agenda?dia=${dia}${id ? `&prof=${id}` : ""}`} className={`rounded-full px-3 py-1.5 ${(prof ?? "") === id ? "bg-accent text-white" : "bg-black/5"}`}>{nome}</Link>)}</span>}
      </div>
      {escreve && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Gerar horários (meus)</h2><FormGerar dia={dia} /></Card>}
      <div className="mb-3 flex flex-wrap gap-3 text-[13px]" aria-label="Aguardando por risco">
        {([["EMERGENCIA", "Emergência", "text-bad"], ["MUITO_URGENTE", "Muito urgente", "text-orange-600"], ["URGENTE", "Urgente", "text-yellow-600"], ["POUCO_URGENTE", "Pouco urgente", "text-ok"], ["NORMAL", "Normal", "text-accent"]] as const).map(([r, n, c]) => <span key={r} className={`font-medium ${c}`}>{n} ({contagem(r)})</span>)}
      </div>
      <Card>
        {itens.length === 0 ? <p className="py-8 text-center text-muted">Nenhum horário neste dia.</p> : (
          <ul className="divide-y divide-hairline">
            {itens.map(({ h, profissional, agendamento: a }) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div><span className="text-[17px] font-medium tabular-nums">{hora(h.inicio)}</span>
                  <span className="ml-3 text-[14px] text-muted">{profissional} · {h.duracaoMin} min</span></div>
                {a ? (
                  <div className="flex flex-wrap items-center gap-3 text-[14px]">
                    <Link href={`/pacientes/${a.a.cidadaoId}`} className="font-medium text-accent hover:underline">{a.nome}</Link>
                    <span className="text-muted">({a.a.status === "CHEGOU" ? `chegou${a.a.risco ? ` · ${a.a.risco.replaceAll("_", " ").toLowerCase()}` : ""}` : a.a.status.toLowerCase()})</span>
                    {escreve && a.a.status === "AGENDADO" && (
                      <form action={situacao} className="flex items-center gap-2"><input type="hidden" name="id" value={a.a.id} />
                        <select name="risco" defaultValue="NORMAL" aria-label="Risco" className="rounded-lg bg-black/[.06] px-2 py-1"><option value="EMERGENCIA">Emergência</option><option value="MUITO_URGENTE">Muito urgente</option><option value="URGENTE">Urgente</option><option value="POUCO_URGENTE">Pouco urgente</option><option value="NORMAL">Normal</option></select>
                        <button name="acao" value="CHEGOU" className="text-ok hover:underline">Chegou</button>
                        <button name="acao" value="FALTOU" className="text-muted hover:underline">Faltante</button>
                        <button name="acao" value="DESMARCAR" className="text-bad hover:underline">Desmarcar</button></form>)}
                    {escreve && a.a.status === "AGENDADO" && itens.some((x) => !x.agendamento && x.h.id !== h.id) && (
                      <form action={transferir} className="flex items-center gap-2"><input type="hidden" name="id" value={a.a.id} />
                        <select name="novoHorarioId" aria-label="Transferir para" className="rounded-lg bg-black/[.06] px-2 py-1">{itens.filter((x) => !x.agendamento && x.h.id !== h.id).map((x) => <option key={x.h.id} value={x.h.id}>{hora(x.h.inicio)} · {x.profissional}</option>)}</select>
                        <button className="text-accent hover:underline">Transferir</button></form>)}
                    {escreve && a.a.status === "CHEGOU" && (
                      <form action={situacao} className="flex items-center gap-2"><input type="hidden" name="id" value={a.a.id} />
                        <button name="acao" value="FALTOU" className="text-muted hover:underline">Faltante</button>
                        <button name="acao" value="DESMARCAR" className="text-bad hover:underline">Desmarcar</button></form>)}
                  </div>
                ) : escreve ? <FormMarcar horarioId={h.id} /> : <span className="text-[14px] text-ok">Livre</span>}
              </li>))}
          </ul>)}
      </Card>
    </Shell>
  );
}
