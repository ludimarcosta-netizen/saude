import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { orientacaoParaImpressao } from "@/server/orientacao";
import { Assinatura, Folha } from "../../Folha";

export default async function ImprimirOrientacao({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  const x = await orientacaoParaImpressao(db, comoAtor(s), id);
  const dia = x.o.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return (
    <Folha titulo="Orientações ao paciente" unidade={x.unidade} cnes={x.cnes}>
      <p className="mb-4">
        Paciente: <b>{x.paciente}</b>
        {x.cns ? ` · CNS ${x.cns}` : ""}
        {x.cpf ? ` · CPF ${x.cpf}` : ""}
      </p>
      <div className="min-h-48 border border-black p-4">
        <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{x.o.texto}</p>
      </div>
      <Assinatura nome={x.profissional} cns={x.cnsProf} cbo={x.cbo} data={dia} />
    </Folha>
  );
}
