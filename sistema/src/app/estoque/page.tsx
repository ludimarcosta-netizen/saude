import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { pode } from "@/server/rbac";
import { saldo } from "@/server/estoque";
import { FormDispensa, FormEntrada, FormProduto } from "./Formularios";

export default async function Estoque() {
  const s = await exigirSessao();
  const itens = await saldo(db, comoAtor(s));
  const escreve = pode(s.perfil, "estoque:escrever");
  const produtos = itens.map((i) => ({ id: i.produtoId, nome: i.nome }));
  return (
    <Shell titulo="Estoque e farmácia">
      <Card className="mb-6">
        {itens.length === 0 ? <p className="py-6 text-center text-muted">Nenhum produto cadastrado.</p> : (
          <table className="w-full text-left text-[15px]">
            <thead className="text-[13px] text-muted"><tr><th className="pb-2 font-normal">Produto</th><th className="pb-2 text-right font-normal">Saldo</th><th className="pb-2 text-right font-normal">Vencido</th><th className="pb-2 text-right font-normal">Próx. validade</th></tr></thead>
            <tbody className="divide-y divide-hairline">
              {itens.map((i) => (
                <tr key={i.produtoId}><td className="py-2">{i.nome}{i.controlado && <span className="ml-2 rounded-full bg-warn/20 px-2 py-0.5 text-[12px]">controlado</span>}</td>
                  <td className="py-2 text-right tabular-nums">{i.total} {i.unidade}</td>
                  <td className={`py-2 text-right tabular-nums ${i.vencido ? "text-bad" : "text-muted"}`}>{i.vencido}</td>
                  <td className="py-2 text-right text-muted">{i.proxVencimento ?? "—"}</td></tr>))}
            </tbody>
          </table>)}
      </Card>
      {escreve && (<>
        {produtos.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Dispensação (primeiro a vencer, primeiro a sair)</h2><FormDispensa produtos={produtos} /></Card>}
        {produtos.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Entrada de lote</h2><FormEntrada produtos={produtos} /></Card>}
        <Card><h2 className="mb-3 text-[17px] font-semibold">Novo produto</h2><FormProduto /></Card>
      </>)}
    </Shell>
  );
}
