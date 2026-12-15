import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { laudoParaImpressao, linhasDoExame } from "@/server/laboratorio";
import { Assinatura, Folha } from "../../Folha";

export default async function ImprimirLaudo({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const id = (await params).id;
  const x = await laudoParaImpressao(db, comoAtor(s), id);
  const linhas = await linhasDoExame(db, comoAtor(s), id); // resultado por parâmetro (modelo de laudo), quando houver
  const dia = x.e.resultadoEm ? x.e.resultadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
  const isImagem = x.e.tipo === "IMAGEM";
  return (
    <Folha titulo={isImagem ? "Laudo de exame / imagem" : "Laudo de exame"} unidade={x.unidade} cnes={x.cnes}>
      <p className="mb-3">Paciente: <b>{x.paciente}</b>{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>
      {(x.e.prestadorDestino || x.e.dataPrevista) && (
        <p className="mb-3 text-[12px]">
          {x.e.prestadorDestino ? `Prestador: ${x.e.prestadorDestino}` : ""}
          {x.e.prestadorDestino && x.e.dataPrevista ? " · " : ""}
          {x.e.dataPrevista ? `Data prevista: ${x.e.dataPrevista.split("-").reverse().join("/")}${x.e.horaPrevista ? ` às ${x.e.horaPrevista}` : ""}` : ""}
        </p>
      )}
      {linhas.length > 0 ? (
        <>
          <p className="mb-1 font-semibold">{x.e.nomeExame}{x.e.material ? ` (${x.e.material.toLowerCase()})` : ""}</p>
          {x.e.metodo && <p className="mb-1 text-[12px]">Método: {x.e.metodo}</p>}
          <table className="w-full border-collapse text-left"><thead><tr className="border-b border-black"><th className="py-1">Parâmetro</th><th>Resultado</th><th>Unidade</th><th>Referência</th></tr></thead>
            <tbody>{linhas.map((l) => (
              <tr key={l.id}><td className={`py-0.5 ${l.negrito ? "font-bold" : ""}`} style={{ paddingLeft: l.identacao * 14 }}>{l.campo}</td>
                <td className={l.alterado ? "font-bold" : ""}>{l.valor ?? ""}{l.alterado ? " *" : ""}</td><td>{l.unidade ?? ""}</td><td>{l.referencia ?? ""}</td></tr>))}</tbody></table>
          {linhas.some((l) => l.alterado) && <p className="mt-2 text-[11px]">* Resultado fora da faixa de referência.</p>}
        </>
      ) : x.e.laudoTexto ? (
        <div className="my-2 border border-black p-3">
          <p className="mb-1 font-semibold">{x.e.nomeExame}</p>
          {x.e.metodo && <p className="mb-2 text-[12px]">Método: {x.e.metodo}</p>}
          {x.e.resultado && <p className="mb-2 text-[13px]"><b>Conclusão/Resumo:</b> {x.e.resultado}</p>}
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{x.e.laudoTexto}</p>
        </div>
      ) : (
        <table className="w-full border-collapse text-left"><thead><tr className="border-b border-black"><th className="py-1">Exame</th><th>Resultado</th><th>Referência</th></tr></thead>
        <tbody><tr><td className="py-2">{x.e.nomeExame}{x.e.material ? ` (${x.e.material.toLowerCase()})` : ""}</td><td><b>{x.e.resultado}</b> {x.e.unidade}</td><td>{x.e.referencia ?? "—"}</td></tr></tbody></table>
      )}
      {linhas.length === 0 && !x.e.laudoTexto && x.e.metodo && <p className="mt-2 text-[12px]">Método: {x.e.metodo}</p>}
      <Assinatura nome={x.liberou ?? "—"} cns={x.cnsProf} cbo={x.cbo} data={dia} />
    </Folha>
  );
}
