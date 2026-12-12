import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { receitaParaImpressao } from "@/server/receita";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");

export default async function ImprimirReceita({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  const x = await receitaParaImpressao(db, comoAtor(s), id);
  return (
    <Folha titulo="Receituário" unidade={x.unidade} cnes={x.cnes}>
      <p className="mb-4">Paciente: <b>{x.paciente}</b>{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>
      <ol className="space-y-4">
        {x.itens.map((i, n) => (
          <li key={i.id}><b>{n + 1}. {i.medicamento}{i.concentracao ? ` ${i.concentracao}` : ""}</b> — qtd. {i.quantidade}<br /><span className="pl-5">{i.posologia}{i.viaAdministracao ? ` · via ${i.viaAdministracao.toLowerCase()}` : ""}{i.frequenciaDuracao ? ` · ${i.frequenciaDuracao}` : ""}</span></li>))}
      </ol>
      <p className="mt-6 text-[13px]">{x.r.usoContinuo ? "Uso contínuo. " : ""}Válida por {x.r.validadeDias} dias a partir de {br(x.r.emitidaEm)}.</p>
      <Assinatura nome={x.profissional} cns={x.cnsProf} cbo={x.cbo} data={br(x.r.emitidaEm)} />
    </Folha>
  );
}
