import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { aih, cidadao, internacao } from "@/db/schema";
import { gerarLoteAih } from "@/server/aih";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exigir } from "@/server/rbac";
import { pode } from "@/server/rbac";
import { salvarFaixa } from "./actions";
import { FormAih } from "./Formulario";

const atual = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7);

export default async function PaginaAih({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "faturamento:gerar");
  const q = (await searchParams).mes;
  const mes = q && /^\d{4}-\d{2}$/.test(q) ? q : atual();
  const competencia = mes.replace("-", "");
  const ator = comoAtor(s);
  const [ano, m] = [Number(mes.slice(0, 4)), Number(mes.slice(5))];
  const altas = await db.select({ id: internacao.id, nome: cidadao.nome, alta: internacao.altaEm, aih: aih.numeroAih }).from(internacao)
    .innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId)).leftJoin(aih, eq(aih.internacaoId, internacao.id))
    .where(and(eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "ALTA"), isNull(internacao.excluidoEm), gte(internacao.altaEm, new Date(Date.UTC(ano, m - 2, 1))), lt(internacao.altaEm, new Date(Date.UTC(ano, m - 1, 1)))));
  const lote = await gerarLoteAih(db, ator, competencia, 1);
  const sem = altas.filter((a) => !a.aih).map((a) => ({ id: a.id, rotulo: `${a.nome} · alta ${a.alta?.toLocaleDateString("pt-BR")}` }));
  return (
    <Shell titulo="Faturamento SUS · AIH">
      <Card className="mb-6">
        <form className="flex flex-wrap items-end gap-3"><label className="text-[13px] text-muted">Competência de apresentação
          <input type="month" name="mes" defaultValue={mes} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
          <button className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Atualizar</button>
          {lote.itens.length > 0 && <a href={`/faturamento/aih/arquivo?competencia=${competencia}&lote=1`} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Baixar SISAIH01 ({lote.itens.length} AIH)</a>}
        </form>
        <p className="mt-3 text-[14px] text-muted">Apresentação {mes}: altas do mês anterior. {altas.length} alta(s) na competência · {lote.itens.length} pronta(s) · {lote.pendencias.length} pendente(s)</p>
      </Card>
      {sem.length > 0 && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Preencher dados da AIH</h2><FormAih pendentes={sem} /></Card>}
      {lote.pendencias.length > 0 && (
        <Card><h2 className="mb-3 text-[17px] font-semibold">Pendências</h2>
          <ul className="divide-y divide-hairline text-[14px]">{lote.pendencias.map((p) => <li key={p.internacaoId} className="py-2"><span className="text-muted">{altas.find((a) => a.id === p.internacaoId)?.nome ?? p.internacaoId.slice(0, 8)}</span> · {p.motivo}</li>)}</ul></Card>)}
      <p className="mt-6 text-[13px] text-muted">Layout oficial do SISAIH01 (07/2026). Ainda não validado por importação no programa oficial.</p>
      {pode(s.perfil, "usuario:gerir") && (
        <Card className="mt-6">
          <h2 className="mb-2 text-[17px] font-semibold">Faixa de numeração de AIH (autorizada pela SES)</h2>
          <form action={salvarFaixa} className="flex flex-wrap items-end gap-3 text-[14px]">
            <label>Prefixo (UF+ano+tipo, 5 dígitos)<input name="prefixo" required pattern="\d{4}[1-9]" maxLength={5} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2" placeholder="52261" /></label>
            <label>Sequência inicial<input name="seqInicio" required inputMode="numeric" className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2" /></label>
            <label>Sequência final<input name="seqFim" required inputMode="numeric" className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2" /></label>
            <button className="rounded-full bg-accent px-5 py-2.5 text-white">Cadastrar faixa</button>
          </form>
        </Card>)}
    </Shell>
  );
}
