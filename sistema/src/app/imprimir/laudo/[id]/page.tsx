import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { laudoParaImpressao } from "@/server/laboratorio";
import { Assinatura, Folha } from "../../Folha";

export default async function ImprimirLaudo({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await laudoParaImpressao(db, comoAtor(s), (await params).id);
  const dia = x.e.resultadoEm ? x.e.resultadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
  return (
    <Folha titulo="Laudo de exame" unidade={x.unidade} cnes={x.cnes}>
      <p className="mb-4">Paciente: <b>{x.paciente}</b>{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>
      <table className="w-full border-collapse text-left"><thead><tr className="border-b border-black"><th className="py-1">Exame</th><th>Resultado</th><th>Referência</th></tr></thead>
        <tbody><tr><td className="py-2">{x.e.nomeExame}{x.e.material ? ` (${x.e.material.toLowerCase()})` : ""}</td><td><b>{x.e.resultado}</b> {x.e.unidade}</td><td>{x.e.referencia ?? "—"}</td></tr></tbody></table>
      <Assinatura nome={x.liberou ?? "—"} cns={x.cnsProf} cbo={x.cbo} data={dia} />
    </Folha>
  );
}
