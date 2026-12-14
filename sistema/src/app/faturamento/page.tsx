import { and, desc, eq, gt, isNull, like, sql } from "drizzle-orm";
import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { AlertBanner, Badge, btnPrimary, btnSecondary, btnSm, inputCls, labelCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { envioIntegracao, producaoAmbulatorial } from "@/db/schema";
import { formatarDataBr, formatarDataHoraBr, hojeNoFuso } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { competenciaBpaFechada, resumirProducao } from "@/server/faturamento";
import { obterConfigMunicipio } from "@/server/municipio";
import { exigir } from "@/server/rbac";
import { BotaoFecharCompetencia } from "./BotaoFecharCompetencia";

const porMotivo = (ps: { motivo: string }[]) => {
  const m = new Map<string, number>();
  for (const p of ps) m.set(p.motivo, (m.get(p.motivo) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
};

export default async function Faturamento({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "faturamento:gerar");
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const mes = sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : hojeNoFuso(fuso).slice(0, 7);
  const competencia = mes.replace("-", "");
  const ator = comoAtor(s);

  let novas = 0;
  let r: Awaited<ReturnType<typeof resumirProducao>> | null = null;
  let erro: string | null = null;

  const [gerados, fechamento] = await Promise.all([
    db
      .select()
      .from(envioIntegracao)
      .where(and(eq(envioIntegracao.sistema, "BPA"), like(envioIntegracao.referencia, `%:${competencia}:${ator.estabelecimentoId}`)))
      .orderBy(desc(envioIntegracao.criadoEm))
      .limit(6),
    competenciaBpaFechada(db, ator, competencia),
  ]);

  try {
    r = await resumirProducao(db, ator, competencia);
  } catch (e) {
    erro = e instanceof Error ? e.message : "Erro ao resumir produção";
  }

  const ultimoArquivo = gerados.find((g) => !g.referencia.startsWith("FECHAMENTO:"));
  if (ultimoArquivo) {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(producaoAmbulatorial)
      .where(
        and(
          eq(producaoAmbulatorial.estabelecimentoId, ator.estabelecimentoId),
          eq(producaoAmbulatorial.competenciaApresentacao, competencia),
          isNull(producaoAmbulatorial.excluidoEm),
          gt(producaoAmbulatorial.criadoEm, ultimoArquivo.criadoEm),
        ),
      );
    novas = n;
  }

  return (
    <Shell
      titulo="Faturamento SUS · BPA"
      subtitulo="Produção ambulatorial (BPA-C consolidado e BPA-I individualizado), pendências e fechamento."
      acoes={
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/faturamento/aih" className={btnSm}>
            AIH Hospitalar (SISAIH01)
          </Link>
          <Link href="/faturamento/esus" className={btnSm}>
            e-SUS (Lote LEDI)
          </Link>
        </div>
      }
    >
      <Card className="mb-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <form className="flex flex-wrap items-end gap-3">
            <label className={labelCls}>
              Competência
              <input type="month" name="mes" defaultValue={mes} className={`${inputCls} !w-44 font-mono`} />
            </label>
            <button className={btnSecondary}>Atualizar</button>
            {r && r.linhasC > 0 && (
              <a href={`/faturamento/bpa?competencia=${competencia}&tipo=C`} className={btnPrimary}>
                Baixar BPA-C ({r.linhasC} linhas)
              </a>
            )}
            {r && r.linhasI > 0 && (
              <a href={`/faturamento/bpa?competencia=${competencia}`} className={btnPrimary}>
                Baixar BPA-I ({r.linhasI} linhas)
              </a>
            )}
          </form>
          <div className="flex flex-wrap items-center gap-3">
            {fechamento ? (
              <Badge variant="ok">Fechada em {formatarDataBr(fechamento.criadoEm, fuso)}</Badge>
            ) : (
              <>
                <Badge variant="warn">Competência aberta</Badge>
                <BotaoFecharCompetencia competencia={competencia} mes={mes} />
              </>
            )}
          </div>
        </div>
        {erro && (
          <AlertBanner tipo="erro" role="alert">
            {erro}
          </AlertBanner>
        )}
        {r && r.resumo.total === 0 && !erro && (
          <p className="text-[13px] text-muted">Nenhuma produção registrada nesta competência para esta unidade.</p>
        )}
      </Card>

      {r && r.resumo.total > 0 && (
        <Card className="mb-5">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Resumo da competência {mes}</h2>
          <ul className="grid gap-2 text-[13px] sm:grid-cols-2">
            <li>
              <b>{r.resumo.bpaC}</b> unidades no <b>BPA-C</b> ({r.linhasC} linhas)
            </li>
            <li>
              <b>{r.resumo.bpaI}</b> unidades no <b>BPA-I</b> ({r.linhasI} linhas)
            </li>
            <li>
              <b>{r.resumo.fora.APS}</b> da Atenção Básica (PAB): exportados pelo e-SUS
            </li>
            <li>
              <b>{r.resumo.fora.OUTRO}</b> de AIH, APAC ou RAAS (instrumento próprio)
            </li>
            <li>
              <b>{r.resumo.fora.LOCAL}</b> códigos internos (não faturáveis no SIA)
            </li>
            <li className={r.problemas.length ? "font-semibold text-bad" : "text-ok"}>
              <b>{r.problemas.length}</b> com pendência (não entram no arquivo até corrigir)
            </li>
          </ul>
        </Card>
      )}

      {r && r.problemas.length > 0 && (
        <Card className="mb-5">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Pendências para corrigir ({r.problemas.length})</h2>
          <ul className="mb-4 space-y-1 text-[13px]">
            {[...porMotivo(r.problemas)].map(([m, n]) => (
              <li key={m}>
                <b>{n}</b> × {m}
              </li>
            ))}
          </ul>
          <p className="mb-2 text-[12px] text-muted">Mostrando até 50 registros pendentes:</p>
          <ul className="divide-y divide-hairline text-[13px]">
            {r.problemas.slice(0, 50).map((p) => (
              <li key={p.producaoId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-mono text-[12px] text-muted">{p.referencia}</span> · {p.motivo}
                </span>
                {p.cidadaoId && (
                  <Link href={`/pacientes/${p.cidadaoId}`} className="text-[12px] font-medium text-accent hover:underline">
                    Abrir prontuário →
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {gerados.filter((g) => !g.referencia.startsWith("FECHAMENTO:")).length > 0 && (
        <Card className="mb-5">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Arquivos gerados nesta competência</h2>
          <ul className="divide-y divide-hairline text-[13px]">
            {gerados
              .filter((g) => !g.referencia.startsWith("FECHAMENTO:"))
              .map((g) => {
                const p = g.payload as { linhas: number; pendencias: number; sha256: string };
                return (
                  <li key={g.id} className="py-2">
                    <span className="font-mono text-[12px] text-muted">{formatarDataHoraBr(g.criadoEm, fuso)}</span> · BPA-
                    {g.referencia.startsWith("C") ? "C" : "I"} · {p.linhas} linhas · {p.pendencias} pendências ·{" "}
                    <span className="font-mono text-[12px] text-muted">{p.sha256.slice(0, 10)}</span>
                  </li>
                );
              })}
          </ul>
          {novas > 0 && (
            <AlertBanner tipo="erro" role="alert" className="mt-3">
              Há {novas} linha(s) de produção nova(s) desde o último arquivo gerado: gere o arquivo novamente antes de enviar.
            </AlertBanner>
          )}
        </Card>
      )}

      <p className="text-[12px] text-muted">
        Layout oficial DATASUS BPA-C/BPA-I validado no BPA Magnético 05.01.
      </p>
    </Shell>
  );
}
