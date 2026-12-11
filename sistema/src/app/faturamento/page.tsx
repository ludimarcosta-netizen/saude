import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { cabecalhoDoAmbiente, gerarBpaCompetencia, type ResultadoBpa } from "@/server/faturamento";
import { exigir } from "@/server/rbac";

const atual = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7);

export default async function Faturamento({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "faturamento:gerar");
  const q = (await searchParams).mes;
  const mes = q && /^\d{4}-\d{2}$/.test(q) ? q : atual();
  const competencia = mes.replace("-", "");
  let r: ResultadoBpa | null = null;
  let erro: string | null = null;
  try { r = await gerarBpaCompetencia(db, comoAtor(s), competencia, cabecalhoDoAmbiente()); }
  catch (e) { erro = e instanceof Error ? e.message : "Erro"; }
  return (
    <Shell titulo="Faturamento SUS · BPA">
      <Card className="mb-6">
        <form className="flex flex-wrap items-end gap-3"><label className="text-[13px] text-muted">Competência
          <input type="month" name="mes" defaultValue={mes} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
          <button className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Atualizar</button>
          {r?.arquivo && <a href={`/faturamento/bpa?competencia=${competencia}`} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Baixar BPA-I ({r.linhas} linhas)</a>}
          <a href="/faturamento/aih" className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">AIH hospitalar</a>
          <a href="/faturamento/esus" className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">e-SUS (lote)</a>
          <a href={`/faturamento/bpa?competencia=${competencia}&tipo=C`} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Baixar BPA-C (consolidado)</a>
        </form>
        {erro && <p role="alert" className="mt-3 text-[14px] text-bad">{erro}</p>}
        {r && !r.arquivo && !erro && <p className="mt-3 text-muted">Nenhuma linha válida nesta competência.</p>}
      </Card>
      {r && r.problemas.length > 0 && (
        <Card>
          <h2 className="mb-3 text-[17px] font-semibold">Atendimentos fora do arquivo ({r.problemas.length})</h2>
          <ul className="divide-y divide-hairline text-[14px]">{r.problemas.map((p) => <li key={p.atendimentoId} className="py-2"><span className="text-muted">{p.atendimentoId.slice(0, 8)}</span> · {p.motivo}</li>)}</ul>
        </Card>)}
      <p className="mt-6 text-[13px] text-muted">Formato conforme o layout oficial do BPA (DATASUS). BPA-C e BPA-I foram aceitos na importação do BPA Magnético 05.01 (arquivos de teste).</p>
    </Shell>
  );
}
