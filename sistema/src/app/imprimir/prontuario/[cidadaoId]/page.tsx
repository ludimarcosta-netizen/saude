import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { prontuarioParaImpressao } from "@/server/prontuario-impressao";
import { Folha } from "../../Folha";
import { Justificativa } from "./Justificativa";

const UUID = /^[0-9a-f-]{36}$/i;
const br = (d: string) => d.split("-").reverse().join("/");
/** Relatório de prontuário (SIGSS): pede justificativa, registra a impressão e só então mostra os atendimentos finalizados. */
export default async function ImprimirProntuario({ params, searchParams }: { params: Promise<{ cidadaoId: string }>; searchParams: Promise<{ protocolo?: string }> }) {
  const s = await exigirSessao();
  const { cidadaoId } = await params;
  if (!UUID.test(cidadaoId)) notFound();
  const protocolo = (await searchParams).protocolo;
  if (!protocolo || !UUID.test(protocolo)) {
    return <Shell titulo="Relatório de prontuário"><div className="janela"><div className="janela-titulo">Justificativa para impressão do prontuário</div><Justificativa cidadaoId={cidadaoId} /></div></Shell>;
  }
  const x = await prontuarioParaImpressao(db, comoAtor(s), cidadaoId, protocolo);
  return (
    <Folha titulo="Prontuário do paciente" unidade={x.unidade.nome} cnes={x.unidade.cnes}>
      <p className="mb-1">Paciente: <b>{x.paciente.nome}</b> · Nascimento {br(x.paciente.nascimento)}{x.paciente.cns ? ` · CNS ${x.paciente.cns}` : ""}</p>
      <p className="mb-4 text-[12px]">Impressão registrada · Justificativa: {x.justificativa}</p>
      {x.itens.length === 0 && <p>Nenhum atendimento finalizado.</p>}
      <ul className="space-y-5">
        {x.itens.map(({ a, profissional, cbo }) => (
          <li key={a.id} className="break-inside-avoid border-b border-black/20 pb-3">
            <p className="text-[13px] font-semibold">{a.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })} · {profissional}{cbo ? ` (CBO ${cbo})` : ""}{a.cid10 ? ` · CID ${a.cid10}` : ""}</p>
            {([["Subjetivo", a.subjetivo], ["Objetivo", a.objetivo], ["Avaliação", a.avaliacao], ["Plano", a.plano]] as const).filter(([, t]) => t).map(([r, t]) => <p key={r} className="whitespace-pre-wrap"><b>{r}:</b> {t}</p>)}
          </li>))}
      </ul>
    </Folha>
  );
}
