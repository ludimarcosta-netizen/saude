import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { encaminhamentoParaImpressao } from "@/server/regulacao";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
export default async function ImprimirEncaminhamento({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await encaminhamentoParaImpressao(db, comoAtor(s), (await params).id);
  return (
    <Folha titulo="Guia de encaminhamento" unidade={x.unidade} cnes={x.cnes}>
      <p>Paciente: <b>{x.paciente}</b> · Nascimento {br(x.nascimento)}{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>
      <p className="mt-3">Encaminho o(a) paciente para: <b>{x.e.especialidade}</b>{x.e.procedimento ? ` (procedimento ${x.e.procedimento})` : ""}.</p>
      <p className="mt-3">Classificação de risco: <b>{x.e.risco}</b> · CID-10: <b>{x.e.cid10}</b></p>
      <p className="mt-3"><b>Justificativa clínica:</b> {x.e.justificativa}</p>
      {x.e.destino && <p className="mt-3">Destino: <b>{x.e.destino}</b>{x.e.dataAgendada ? ` · agendado para ${br(x.e.dataAgendada)}` : ""}</p>}
      <Assinatura nome={x.profissional} cns={x.cnsProf} cbo={x.cbo} data={br(x.e.criadoEm.toISOString().slice(0, 10))} />
    </Folha>
  );
}
