import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { requisicaoParaImpressao } from "@/server/laboratorio";
import { Assinatura, Folha } from "../../Folha";

export default async function ImprimirRequisicao({ params }: { params: Promise<{ cidadaoId: string }> }) {
  const s = await exigirSessao();
  const x = await requisicaoParaImpressao(db, comoAtor(s), (await params).cidadaoId);
  return (
    <Folha titulo="Requisição de exames" unidade={x.unidade.nome} cnes={x.unidade.cnes}>
      <p className="mb-4">Paciente: <b>{x.paciente.nome}</b>{x.paciente.cns ? ` · CNS ${x.paciente.cns}` : ""}{x.paciente.cpf ? ` · CPF ${x.paciente.cpf}` : ""}</p>
      <ol className="list-decimal space-y-1 pl-6">{x.itens.map(({ e }) => <li key={e.id}>{e.nomeExame} <span className="text-[12px]">({e.procedimento})</span></li>)}</ol>
      <Assinatura nome={x.solicitante} cns={x.cnsProf} cbo={x.cbo} data={new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10).split("-").reverse().join("/")} />
    </Folha>
  );
}
