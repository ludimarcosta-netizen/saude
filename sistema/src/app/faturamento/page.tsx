import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { resumirProducao } from "@/server/faturamento";
import { envioIntegracao, producaoAmbulatorial } from "@/db/schema";
import { and, desc, eq, gt, isNull, like, sql } from "drizzle-orm";
import { exigir } from "@/server/rbac";

const porMotivo = (ps: { motivo: string }[]) => {
  const m = new Map<string, number>();
  for (const p of ps) m.set(p.motivo, (m.get(p.motivo) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
};
const atual = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7);

export default async function Faturamento({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "faturamento:gerar");
  const q = (await searchParams).mes;
  const mes = q && /^\d{4}-\d{2}$/.test(q) ? q : atual();
  const competencia = mes.replace("-", "");
  let novas = 0;
  let r: Awaited<ReturnType<typeof resumirProducao>> | null = null;
  let erro: string | null = null;
  const ator = comoAtor(s);
  const gerados = await db.select().from(envioIntegracao)
    .where(and(eq(envioIntegracao.sistema, "BPA"), like(envioIntegracao.referencia, `%:${competencia}:${ator.estabelecimentoId}`))).orderBy(desc(envioIntegracao.criadoEm)).limit(6);
  try { r = await resumirProducao(db, comoAtor(s), competencia); }
  catch (e) { erro = e instanceof Error ? e.message : "Erro"; }
  if (gerados[0]) {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(producaoAmbulatorial).where(and(
      eq(producaoAmbulatorial.estabelecimentoId, ator.estabelecimentoId), eq(producaoAmbulatorial.competenciaApresentacao, competencia),
      isNull(producaoAmbulatorial.excluidoEm), gt(producaoAmbulatorial.criadoEm, gerados[0].criadoEm)));
    novas = n;
  }
  return (
    <Shell titulo="Faturamento SUS · BPA">
      <Card className="mb-6">
        <form className="flex flex-wrap items-end gap-3"><label className="text-[13px] text-muted">Competência
          <input type="month" name="mes" defaultValue={mes} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
          <button className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Atualizar</button>
          {r && r.linhasC > 0 && <a href={`/faturamento/bpa?competencia=${competencia}&tipo=C`} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Baixar BPA-C ({r.linhasC} linhas)</a>}
          {r && r.linhasI > 0 && <a href={`/faturamento/bpa?competencia=${competencia}`} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Baixar BPA-I ({r.linhasI} linhas)</a>}
          <a href="/faturamento/aih" className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">AIH hospitalar</a>
          <a href="/faturamento/esus" className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">e-SUS (lote)</a>
        </form>
        {erro && <p role="alert" className="mt-3 text-[14px] text-bad">{erro}</p>}
        {r && r.resumo.total === 0 && !erro && <p className="mt-3 text-muted">Nenhuma produção registrada nesta competência para esta unidade.</p>}
      </Card>
      {r && r.resumo.total > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[17px] font-semibold">Produção da competência {mes}</h2>
          <ul className="grid gap-2 text-[14px] sm:grid-cols-2">
            <li><b>{r.resumo.bpaC}</b> unidades no <b>BPA-C</b> ({r.linhasC} linhas)</li>
            <li><b>{r.resumo.bpaI}</b> unidades no <b>BPA-I</b> ({r.linhasI} linhas)</li>
            <li><b>{r.resumo.fora.APS}</b> da Atenção Básica (PAB): vão pelo e-SUS, não pelo SIA</li>
            <li><b>{r.resumo.fora.OUTRO}</b> de AIH, APAC ou RAAS (instrumento próprio)</li>
            <li><b>{r.resumo.fora.LOCAL}</b> códigos internos (não são procedimentos do SUS)</li>
            <li className={r.problemas.length ? "text-bad" : ""}><b>{r.problemas.length}</b> com pendência (não entram no arquivo)</li>
          </ul>
        </Card>)}
      {r && r.problemas.length > 0 && (
        <Card>
          <h2 className="mb-3 text-[17px] font-semibold">Pendências para corrigir ({r.problemas.length})</h2>
          <ul className="mb-4 text-[14px]">{[...porMotivo(r.problemas)].map(([m, n]) => <li key={m}><b>{n}</b> × {m}</li>)}</ul>
          <p className="mb-1 text-[13px] text-muted">Primeiras {Math.min(50, r.problemas.length)}:</p>
          <ul className="divide-y divide-hairline text-[14px]">{r.problemas.slice(0, 50).map((p) => <li key={p.producaoId} className="py-2"><span className="text-muted">{p.referencia}</span> · {p.motivo}</li>)}</ul>
        </Card>)}
      {gerados.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-2 text-[17px] font-semibold">Arquivos já gerados nesta competência</h2>
          <ul className="text-[14px]">{gerados.map((g) => { const p = g.payload as { linhas: number; pendencias: number; sha256: string }; return (
            <li key={g.id}>{g.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · BPA-{g.referencia.startsWith("C") ? "C" : "I"} · {p.linhas} linhas · {p.pendencias} pendências · <span className="text-muted">{p.sha256.slice(0, 10)}</span></li>); })}</ul>
          {novas > 0 && <p role="alert" className="mt-2 text-[14px] text-bad">Há {novas} linhas de produção novas desde o último arquivo gerado: gere de novo antes de enviar.</p>}
          <p className="mt-2 text-[13px] text-muted">Antes de enviar ao SIA, confira se o mesmo arquivo (mesma impressão digital) já não foi enviado.</p>
        </Card>)}
      <p className="mt-6 text-[13px] text-muted">Formato conforme o layout oficial do BPA (DATASUS). BPA-C e BPA-I foram aceitos na importação do BPA Magnético 05.01 (arquivos de teste).</p>
    </Shell>
  );
}
