import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { instalacaoDoAmbiente } from "@/lib/integracoes/esus/instalacao";
import { comoAtor, exigirSessao } from "@/server/auth";
import { gerarLoteAtividadeColetiva } from "@/server/esus";
import { exigir } from "@/server/rbac";

export const dynamic = "force-dynamic";
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const dia = /^\d{4}-\d{2}-\d{2}$/;

/** Lote e-SUS APS da Ficha de Atividade Coletiva (procedimentos coletivos) do período: baixa o .zip e lista o que impede cada atividade de sair. */
export default async function EsusAtividadeColetiva({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "faturamento:gerar");
  const q = await searchParams;
  const ate = q.ate && dia.test(q.ate) ? q.ate : hoje();
  const de = q.de && dia.test(q.de) ? q.de : ate.slice(0, 8) + "01";
  let resumo: { fichas: number; pendencias: string[] } | null = null;
  let erro: string | null = null;
  try {
    const { ibge, instalacao } = instalacaoDoAmbiente();
    const r = await gerarLoteAtividadeColetiva(db, comoAtor(s), { de, ate, ibge, instalacao });
    resumo = { fichas: r.fichas, pendencias: r.pendencias };
  } catch (e) { erro = e instanceof Error ? e.message : "Erro"; }
  return (
    <Shell titulo="e-SUS APS · Atividade Coletiva">
      <Card className="mb-6">
        <form className="flex flex-wrap items-end gap-3">
          <label className="text-[13px] text-muted">De<input type="date" name="de" defaultValue={de} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
          <label className="text-[13px] text-muted">Até<input type="date" name="ate" defaultValue={ate} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
          <button className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Atualizar</button>
          {resumo && resumo.fichas > 0 && <a href={`/faturamento/esus/atividades-coletivas/arquivo?de=${de}&ate=${ate}`} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Baixar lote .esus ({resumo.fichas} ficha{resumo.fichas > 1 ? "s" : ""})</a>}
        </form>
        {erro && <p role="alert" className="mt-3 text-[14px] text-bad">{erro}</p>}
        {resumo && resumo.fichas === 0 && !erro && <p className="mt-3 text-muted">Nenhuma ficha completa neste período.</p>}
      </Card>
      {resumo && resumo.pendencias.length > 0 && (
        <Card><h2 className="mb-3 text-[17px] font-semibold">Pendências ({resumo.pendencias.length})</h2>
          <ul className="divide-y divide-hairline text-[14px]">{resumo.pendencias.slice(0, 100).map((p) => <li key={p} className="py-2">{p}</li>)}</ul></Card>)}
      <p className="mt-6 text-[13px] text-muted">Uma ficha por atividade (tipo avaliação/procedimento coletivo), no leiaute oficial. Não envia temas nem práticas em saúde. Gerada conforme o IDL público; ainda não validada no PEC. <Link href="/faturamento/esus" className="text-accent underline">Atendimento Individual</Link></p>
    </Shell>
  );
}
