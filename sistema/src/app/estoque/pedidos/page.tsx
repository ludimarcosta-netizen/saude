import Link from "next/link";
import { ne } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { pedidosDaUnidade } from "@/server/distribuicao";
import { saldo } from "@/server/estoque";
import { pode } from "@/server/rbac";
import { atender, cancelar } from "./actions";
import { FormPedido } from "./Formularios";

const ROTULO: Record<string, string> = { SOLICITADO: "solicitado", ATENDIDO: "atendido", ATENDIDO_PARCIAL: "atendido parcialmente", CANCELADO: "cancelado", EM_ATENDIMENTO: "em atendimento" };
const btn = "rounded-full bg-black/[.06] px-3 py-1 text-[13px]";

export default async function Pedidos() {
  const s = await exigirSessao();
  const ator = comoAtor(s);
  const escreve = pode(s.perfil, "estoque:escrever");
  const pedidos = await pedidosDaUnidade(db, ator);
  const unidades = escreve ? await db.select({ id: estabelecimento.id, nome: estabelecimento.nome }).from(estabelecimento).where(ne(estabelecimento.id, ator.estabelecimentoId)).orderBy(estabelecimento.nome) : [];
  const produtos = escreve ? (await saldo(db, ator)).map((i) => ({ id: i.produtoId, nome: i.nome })) : [];
  return (
    <Shell titulo="Pedidos de distribuição">
      <p className="mb-4 text-[15px]"><Link href="/estoque" className="text-accent">← Estoque</Link></p>
      <Card className="mb-6">
        {pedidos.length === 0 ? <p className="py-6 text-center text-muted">Nenhum pedido.</p> : (
          <ul className="divide-y divide-hairline">
            {pedidos.map(({ p, solicitante, fornecedor, itens }) => {
              const meu = p.fornecedorId === ator.estabelecimentoId;
              return (
                <li key={p.id} className="space-y-1 py-3 text-[15px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-muted">{p.solicitadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {solicitante} → {fornecedor} · {ROTULO[p.status] ?? p.status}</span>
                    {escreve && p.status === "SOLICITADO" && (meu
                      ? <form action={atender}><input type="hidden" name="id" value={p.id} /><button className={btn}>Atender</button></form>
                      : <form action={cancelar}><input type="hidden" name="id" value={p.id} /><button className={btn}>Cancelar</button></form>)}
                    {p.status.startsWith("ATENDIDO") && <a href={`/imprimir/guia-transferencia/${p.id}`} target="_blank" className="text-[13px] text-accent">Imprimir guia</a>}
                  </div>
                  {itens.map(({ i, nome }) => <p key={i.id}>{nome} — pedido {i.quantidadeSolicitada}{p.status.startsWith("ATENDIDO") ? `, atendido ${i.quantidadeAtendida}` : ""}</p>)}
                  {p.observacao && <p className="text-muted">{p.observacao}</p>}
                </li>);
            })}
          </ul>)}
      </Card>
      {escreve && <Card><h2 className="mb-4 text-[21px] font-semibold">Novo pedido</h2><FormPedido unidades={unidades} produtos={produtos} /></Card>}
    </Shell>
  );
}
