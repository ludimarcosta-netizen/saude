import { TIPOS_ENTRADA } from "@/lib/domain/tipos-entrada";
import Link from "next/link";
import { buscarCidadaos } from "@/server/cidadao";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { acesso, usuario } from "@/db/schema";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { comoAtor, exigirSessao } from "@/server/auth";
import { pode } from "@/server/rbac";
import { classesDeProduto, hoje as hojeBr, lotesDoEstabelecimento, movimentacoes, saldo, valorEstoqueAtivo } from "@/server/estoque";
import { alternarValorEstoque } from "./actions";
import { FormAcerto, FormCorrigirLote, FormDispensa, FormEntrada, FormProduto } from "./Formularios";

const reais = (v: number | string) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default async function Estoque({ searchParams }: { searchParams: Promise<{ q?: string; de?: string; ate?: string; classe?: string; pac?: string }> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const hoje = hojeBr();
  const de = /^\d{4}-\d{2}-\d{2}$/.test(sp.de ?? "") ? sp.de! : hoje, ate = /^\d{4}-\d{2}-\d{2}$/.test(sp.ate ?? "") ? sp.ate! : hoje;
  const achadosPac = sp.pac?.trim() ? await buscarCidadaos(db, comoAtor(s), sp.pac) : [];
  const pacienteId = achadosPac.length === 1 ? achadosPac[0].id : undefined;
  const [movs, lotes, prescritores] = await Promise.all([movimentacoes(db, comoAtor(s), { de, ate, cidadaoId: pacienteId }), lotesDoEstabelecimento(db, comoAtor(s)), db.selectDistinct({ id: usuario.id, nome: usuario.nome }).from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id)).where(and(eq(usuario.ativo, true), isNull(usuario.excluidoEm), eq(acesso.estabelecimentoId, s.estabelecimentoId), inArray(acesso.perfil, ["MEDICO", "ENFERMEIRO"]))).orderBy(asc(usuario.nome))]);
  const classes = await classesDeProduto(db, comoAtor(s));
  const comValor = await valorEstoqueAtivo(db, comoAtor(s));
  const classeSel = classes.some((c) => c.codigo === sp.classe) ? sp.classe : undefined;
  const todos = await saldo(db, comoAtor(s), { classeCodigo: classeSel });
  const nomeClasse = new Map(classes.map((c) => [c.codigo, c.nome]));
  const norm = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const itens = q ? todos.filter((i) => norm(i.nome).includes(norm(q))) : todos;
  const escreve = pode(s.perfil, "estoque:escrever");
  const produtos = todos.map((i) => ({ id: i.produtoId, nome: i.nome }));
  return (
    <Shell titulo="Estoque e farmácia">
      <p className="mb-4 text-[15px]"><Link href="/estoque/pedidos" className="text-accent">Pedidos de distribuição →</Link></p>
      {pode(s.perfil, "usuario:gerir") && <form action={alternarValorEstoque} className="mb-4 flex items-center gap-3 text-[14px]"><span className="text-muted">Controle de valores (R$) do estoque: <b>{comValor ? "ativado" : "desativado"}</b></span><input type="hidden" name="ativar" value={comValor ? "0" : "1"} /><button className="rounded-full bg-black/[.06] px-3 py-1">{comValor ? "Desativar" : "Ativar"}</button></form>}
      <form className="mb-4 flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder="Buscar produto" aria-label="Buscar produto" className="min-w-60 flex-1 rounded-xl bg-black/[.06] px-4 py-2.5 outline-none focus:bg-black/[.08]" /><select name="classe" defaultValue={classeSel ?? ""} aria-label="Classe do produto" className="rounded-xl bg-black/[.06] px-3 py-2.5 outline-none"><option value="">Todas as classes</option>{classes.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select><button className="rounded-full bg-black/[.06] px-4 py-2.5 text-[14px]">Filtrar</button></form>
      <Card className="mb-6">
        {itens.length === 0 ? <p className="py-6 text-center text-muted">{q ? "Nenhum produto encontrado." : "Nenhum produto cadastrado."}</p> : (
          <table className="w-full text-left text-[15px]">
            <thead className="text-[13px] text-muted"><tr><th className="pb-2 font-normal">Produto</th><th className="pb-2 text-right font-normal">Saldo</th><th className="pb-2 text-right font-normal">Vencido</th><th className="pb-2 text-right font-normal">Próx. validade</th>{comValor && <th className="pb-2 text-right font-normal">Valor (R$)</th>}</tr></thead>
            <tbody className="divide-y divide-hairline">
              {itens.map((i) => (
                <tr key={i.produtoId}><td className="py-2">{i.nome}{i.concentracao ? ` ${i.concentracao}` : ""}{i.classeCodigo && nomeClasse.get(i.classeCodigo) ? <span className="ml-2 text-[12px] text-muted">{nomeClasse.get(i.classeCodigo)}</span> : null}{i.controlado && <span className="ml-2 rounded-full bg-warn/20 px-2 py-0.5 text-[12px]">controlado</span>}</td>
                  <td className="py-2 text-right tabular-nums">{i.total} {i.unidade}</td>
                  <td className={`py-2 text-right tabular-nums ${i.vencido ? "text-bad" : "text-muted"}`}>{i.vencido}</td>
                  <td className="py-2 text-right text-muted">{i.proxVencimento ?? "—"}</td>
                  {comValor && <td className="py-2 text-right tabular-nums">{i.valor === null ? <span className="text-muted">—</span> : reais(i.valor)}{i.lotesSemCusto > 0 && i.valor !== null && <span title={`${i.lotesSemCusto} lote(s) sem custo informado`} className="ml-1 text-[12px] text-muted">*</span>}</td>}</tr>))}
            </tbody>
            {comValor && <tfoot><tr className="border-t border-hairline font-semibold"><td className="py-2">Valor em estoque{itens.some((i) => i.lotesSemCusto > 0) ? <span className="ml-2 text-[12px] font-normal text-muted">sem os lotes sem custo informado (*)</span> : null}</td><td colSpan={3} /><td className="py-2 text-right tabular-nums">{reais(itens.reduce((t, i) => t + Number(i.valor ?? 0), 0))}</td></tr></tfoot>}
          </table>)}
      </Card>
      <Card className="mb-6">
        <h2 className="mb-3 text-[17px] font-semibold">Movimentações</h2>
        <form className="mb-3 flex flex-wrap items-end gap-3"><input type="hidden" name="q" value={q} /><label className="text-[13px] text-muted">De<input type="date" name="de" defaultValue={de} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink" /></label><label className="text-[13px] text-muted">Até<input type="date" name="ate" defaultValue={ate} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink" /></label><label className="text-[13px] text-muted">Paciente (nome, CNS ou CPF)<input name="pac" defaultValue={sp.pac ?? ""} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink" /></label><button className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Buscar</button></form>
        {sp.pac?.trim() && achadosPac.length !== 1 && <p role="alert" className="mb-2 text-[13px] text-bad">{achadosPac.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF."}</p>}
        {pacienteId && <p className="mb-2 text-[13px] text-muted">Movimentações de {achadosPac[0].nome} no período.</p>}
        {movs.length === 0 ? <p className="text-muted">Nenhuma movimentação no período.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2 pr-3">Data</th><th className="pr-3">Tipo</th><th className="pr-3">Produto</th><th className="pr-3">Lote</th><th className="pr-3">Qtd</th>{comValor && <th className="pr-3">Valor (R$)</th>}<th className="pr-3">Paciente / motivo</th><th>Responsável</th></tr></thead>
            <tbody className="divide-y divide-hairline">{movs.map((m) => <tr key={m.id}><td className="py-2 pr-3 tabular-nums">{m.em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td><td className="pr-3">{m.tipo.replace("_", " ").toLowerCase()}</td><td className="pr-3">{m.produto}</td><td className="pr-3">{m.lote}</td><td className="pr-3 tabular-nums">{m.quantidade}</td>{comValor && <td className="pr-3 tabular-nums">{m.valorUnitario === null ? <span className="text-muted">—</span> : reais(m.quantidade * Number(m.valorUnitario))}</td>}<td className="pr-3">{m.paciente ?? m.motivo ?? ([m.tipoEntrada && TIPOS_ENTRADA[m.tipoEntrada as keyof typeof TIPOS_ENTRADA], m.notaFiscalNumero && `NF ${m.notaFiscalNumero}`, m.fornecedor].filter(Boolean).join(" · ") || "—")}</td><td>{m.responsavel}</td></tr>)}</tbody></table></div>)}
      </Card>
      {escreve && (<>
        {produtos.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Dispensação (primeiro a vencer, primeiro a sair)</h2><FormDispensa prescritores={prescritores} produtos={produtos} /></Card>}
        {produtos.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Entrada de lote</h2><FormEntrada produtos={produtos} comValor={comValor} /></Card>}
        {lotes.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Acerto de estoque</h2><FormAcerto lotes={lotes.map((l) => ({ id: l.id, rotulo: `${l.produto} · lote ${l.lote} · val. ${l.validade} · saldo ${l.quantidade}` }))} /></Card>}
        {lotes.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Corrigir validade ou nome do lote</h2><FormCorrigirLote lotes={lotes.map((l) => ({ id: l.id, rotulo: `${l.produto} · lote ${l.lote} · val. ${l.validade} · saldo ${l.quantidade}` }))} /></Card>}
        <Card><h2 className="mb-3 text-[17px] font-semibold">Novo produto</h2><FormProduto classes={classes} /></Card>
      </>)}
    </Shell>
  );
}
