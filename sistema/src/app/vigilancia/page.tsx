import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exigir, pode } from "@/server/rbac";
import { hoje as hojeBr, listarNotificacoes } from "@/server/vigilancia";
import { rotuloSE } from "@/lib/domain/semana-epi";
import { FormClassificar, FormInvestigacao, FormNotificacao } from "./Formularios";

const br = (d: string) => d.split("-").reverse().join("/");

export default async function Vigilancia() {
  const s = await exigirSessao();
  exigir(s.perfil, "vigilancia:ler");
  const itens = await listarNotificacoes(db, comoAtor(s), 60);
  const hoje = hojeBr();
  const abertas = itens.filter((x) => !x.n.encerradaEm);
  return (
    <Shell titulo="Vigilância · Notificação de agravos">
      {pode(s.perfil, "vigilancia:notificar") && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Nova notificação</h2><FormNotificacao hoje={hoje} /></Card>}
      <Card>
        <h2 className="mb-1 text-[17px] font-semibold">Últimos 60 dias</h2>
        <p className="mb-3 text-[13px] text-muted">{abertas.length} em aberto · {abertas.filter((x) => x.n.prazo === "IMEDIATA").length} imediata(s)</p>
        {itens.length === 0 && <p className="text-muted">Nenhuma notificação no período.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {itens.map(({ n, paciente }) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span><span className="font-medium">{n.cid10}</span> · {paciente} · <span className="text-muted">{br(n.dataNotificacao)} · {rotuloSE(n.dataSintomas)}</span>
                {n.prazo === "IMEDIATA" && <span className="ml-2 rounded-full bg-bad/10 px-2 py-0.5 text-[12px] text-bad">Imediata</span>} <a className="ml-2 text-[12px] text-accent" target="_blank" href={`/imprimir/notificacao/${n.id}`}>Ficha</a></span>
              {n.encerradaEm ? <span className="text-muted">{n.classificacao === "CONFIRMADO" ? "Confirmado" : "Descartado"}</span>
                : pode(s.perfil, "vigilancia:notificar") ? <FormClassificar id={n.id} /> : <span className="text-muted">Suspeito</span>}
              {n.investigado && <span className="w-full text-[12px] text-muted">Investigado em {n.dataInvestigacao ? br(n.dataInvestigacao) : "—"}{n.resultadoInvestigacao ? `: ${n.resultadoInvestigacao}` : ""}</span>}
              {pode(s.perfil, "vigilancia:notificar") && <FormInvestigacao id={n.id} hoje={hoje} atual={n.investigado ? { data: n.dataInvestigacao, resultado: n.resultadoInvestigacao } : undefined} />}
            </li>))}
        </ul>
      </Card>
      <p className="mt-6 text-[13px] text-muted">Registro local de notificação. O envio ao SINAN ainda não está implementado.</p>
    </Shell>
  );
}
