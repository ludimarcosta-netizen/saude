import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { guiaTransferenciaParaImpressao } from "@/server/distribuicao";
import { Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
export default async function ImprimirGuia({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await guiaTransferenciaParaImpressao(db, comoAtor(s), (await params).id);
  return (
    <Folha titulo="Guia de transferência de estoque" unidade={x.origem.nome} cnes={x.origem.cnes}>
      <p className="mb-1">Origem: <b>{x.origem.nome}</b> (CNES {x.origem.cnes})</p>
      <p className="mb-4">Destino: <b>{x.destino.nome}</b> (CNES {x.destino.cnes})</p>
      <table className="w-full border-collapse text-left text-[14px]"><thead><tr className="border-b border-black"><th className="py-1">Produto</th><th>Lote</th><th>Validade</th><th className="text-right">Quantidade</th></tr></thead>
        <tbody>{x.saidas.map((i, n) => <tr key={n} className="border-b border-black/20"><td className="py-1">{i.produto}</td><td>{i.lote}</td><td>{br(i.validade)}</td><td className="text-right tabular-nums">{i.quantidade} {i.unidade}</td></tr>)}</tbody></table>
      <p className="mt-4 text-[13px]">Atendido em {x.p.atendidoEm?.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · situação: {x.p.status === "ATENDIDO" ? "atendido" : "atendido parcialmente"}</p>
      <div className="mt-16 grid grid-cols-2 gap-10 text-center text-[13px]"><div className="border-t border-black pt-1">Responsável pela saída</div><div className="border-t border-black pt-1">Responsável pelo recebimento</div></div>
    </Folha>
  );
}
