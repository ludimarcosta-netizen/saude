import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { SITUACOES, detalheSolicitacao } from "@/server/recepcao";
import { pode } from "@/server/rbac";
import { FormObservacao } from "../Formularios";

export const dynamic = "force-dynamic";
const th = "border-b border-hairline px-3 py-2";
const br = (d: string | null) => (d ? d.split("-").reverse().join("/") : "—");
const quando = (d: Date) => { const i = new Date(d.getTime() - 3 * 3600000).toISOString(); return `${i.slice(0, 10).split("-").reverse().join("/")} ${i.slice(11, 16)}`; };
const ROTULO: Record<string, string> = { SOLICITADO: "Solicitado", AGENDADO: "Agendado", ALTERADO: "Reagendado", CHEGADA_PACIENTE: "Chegada na recepção", CHEGADA_CANCELADA: "Chegada cancelada", CHAMADO: "Paciente chamado", REALIZADO: "Realizado (atendido)", PACIENTE_EVADIDO: "Paciente evadido", ENCERRADO: "Encerrado", OBSERVACAO: "Observação" };

/** Histórico da solicitação: cada mudança de situação com data, hora e quem fez, mais observações livres. */
export default async function Solicitacao({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await detalheSolicitacao(db, comoAtor(s), id).catch(() => null);
  if (!d) notFound();
  const { s: x } = d;
  return (
    <Shell titulo="Recepção — histórico">
      <div className="janela">
        <div className="flex flex-wrap items-center gap-4 p-3 text-[12px]"><span>Paciente: <Link href={`/pacientes/${d.pacienteId}`} className="font-bold text-accent underline">{d.paciente}</Link></span><span>Fila: <b>{d.fila}</b></span><span>Situação: <b>{SITUACOES[x.situacao as keyof typeof SITUACOES]}</b></span><Link className="ml-auto text-accent underline" href="/recepcao">Voltar</Link></div>
        <dl className="grid gap-x-6 gap-y-1 px-3 pb-3 text-[12px] sm:grid-cols-3">
          <div><dt className="text-muted">Procedimento</dt><dd>{x.procedimento ? `${x.procedimento} ${d.proc ?? ""}` : "—"}</dd></div>
          <div><dt className="text-muted">Agendamento</dt><dd>{br(x.agendamentoData)} {x.agendamentoHora}</dd></div>
          <div><dt className="text-muted">Solicitado em</dt><dd>{quando(x.solicitadoEm)}</dd></div>
          {x.observacao && <div className="sm:col-span-3"><dt className="text-muted">Observação</dt><dd className="whitespace-pre-wrap">{x.observacao}</dd></div>}
        </dl>
        <div className="overflow-x-auto px-3 pb-3"><table className="w-full border-collapse text-[12px]">
          <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Data/hora</th><th className={th}>Evento</th><th className={th}>Detalhe</th></tr></thead>
          <tbody>{d.eventos.map((e) => <tr key={e.id} className="border-b border-hairline align-top"><td className="px-1 tabular-nums">{quando(e.criadoEm)}</td><td className="px-1">{ROTULO[e.descricao] ?? e.descricao}</td><td className="whitespace-pre-wrap px-1 text-muted">{e.observacao}</td></tr>)}</tbody>
        </table></div>
        {pode(s.perfil, "agenda:escrever") && <FormObservacao id={id} />}
      </div>
    </Shell>
  );
}
