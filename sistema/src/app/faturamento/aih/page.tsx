import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { Badge, btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { aih, cidadao, internacao } from "@/db/schema";
import { formatarDataBr, hojeNoFuso } from "@/lib/domain/data-hora";
import { gerarLoteAih, listarFaixasAih } from "@/server/aih";
import { comoAtor, exigirSessao } from "@/server/auth";
import { obterConfigMunicipio } from "@/server/municipio";
import { exigir, pode } from "@/server/rbac";
import { salvarFaixa } from "./actions";
import { FormAih } from "./Formulario";

export default async function PaginaAih({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "faturamento:gerar");
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const mes = sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : hojeNoFuso(fuso).slice(0, 7);
  const competencia = mes.replace("-", "");
  const ator = comoAtor(s);
  const [ano, m] = [Number(mes.slice(0, 4)), Number(mes.slice(5))];

  const [altas, lote, faixas] = await Promise.all([
    db
      .select({ id: internacao.id, nome: cidadao.nome, alta: internacao.altaEm, aih: aih.numeroAih })
      .from(internacao)
      .innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
      .leftJoin(aih, eq(aih.internacaoId, internacao.id))
      .where(
        and(
          eq(internacao.estabelecimentoId, ator.estabelecimentoId),
          eq(internacao.status, "ALTA"),
          isNull(internacao.excluidoEm),
          gte(internacao.altaEm, new Date(Date.UTC(ano, m - 2, 1))),
          lt(internacao.altaEm, new Date(Date.UTC(ano, m - 1, 1))),
        ),
      ),
    gerarLoteAih(db, ator, competencia, 1),
    listarFaixasAih(db, ator),
  ]);

  const sem = altas
    .filter((a) => !a.aih)
    .map((a) => ({ id: a.id, rotulo: `${a.nome} · alta ${a.alta ? formatarDataBr(a.alta, fuso) : "—"}` }));

  return (
    <Shell
      titulo="Faturamento SUS · AIH"
      subtitulo="Lote hospitalar SISAIH01, preenchimento de AIH e controle de faixas autorizadas pela SES."
    >
      <Card className="mb-5">
        <form className="flex flex-wrap items-end gap-3">
          <label className={labelCls}>
            Competência de apresentação
            <input type="month" name="mes" defaultValue={mes} className={`${inputCls} !w-44 font-mono`} />
          </label>
          <button className={btnSecondary}>Atualizar</button>
          {lote.itens.length > 0 && (
            <a href={`/faturamento/aih/arquivo?competencia=${competencia}&lote=1`} className={btnPrimary}>
              Baixar SISAIH01 ({lote.itens.length} AIH)
            </a>
          )}
        </form>
        <p className="mt-3 text-[13px] text-muted">
          Apresentação {mes} (altas do mês anterior): <b>{altas.length}</b> alta(s) · <b>{lote.itens.length}</b> pronta(s) ·{" "}
          <b>{lote.pendencias.length}</b> pendente(s)
        </p>
      </Card>

      {sem.length > 0 && (
        <Card className="mb-5">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Preencher dados da AIH</h2>
          <FormAih pendentes={sem} />
        </Card>
      )}

      {lote.pendencias.length > 0 && (
        <Card className="mb-5">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Pendências do lote</h2>
          <ul className="divide-y divide-hairline text-[13px]">
            {lote.pendencias.map((p) => (
              <li key={p.internacaoId} className="py-2">
                <span className="font-medium text-ink">
                  {altas.find((a) => a.id === p.internacaoId)?.nome ?? p.internacaoId.slice(0, 8)}
                </span>{" "}
                · <span className="text-muted">{p.motivo}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mb-5">
        <h2 className="mb-3 text-[15px] font-semibold text-ink">Faixas de numeração de AIH (autorizadas pela SES)</h2>
        {faixas.length === 0 ? (
          <p className="mb-4 text-[13px] text-muted">Nenhuma faixa cadastrada para esta unidade.</p>
        ) : (
          <div className="mb-4 overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                  <th className="px-3 py-2">Prefixo</th>
                  <th className="px-3 py-2">Intervalo</th>
                  <th className="px-3 py-2">Próximo nº</th>
                  <th className="px-3 py-2 text-right">Disponíveis</th>
                  <th className="px-3 py-2">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {faixas.map((f) => (
                  <tr key={f.id}>
                    <td className="px-3 py-2 font-mono font-medium">{f.prefixo}</td>
                    <td className="px-3 py-2 font-mono text-muted">
                      {f.seqInicio} – {f.seqFim}
                    </td>
                    <td className="px-3 py-2 font-mono">{f.proximo}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{f.disponiveis}</td>
                    <td className="px-3 py-2">
                      <Badge variant={f.ativa ? "ok" : "bad"}>{f.ativa ? "Ativa" : "Esgotada / Inativa"}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pode(s.perfil, "usuario:gerir") && (
          <form action={salvarFaixa} className="grid gap-3 sm:grid-cols-4 border-t border-hairline pt-4">
            <label className={labelCls}>
              Prefixo (5 dígitos) *
              <input name="prefixo" required pattern="\d{4}[1-9]" maxLength={5} className={`${inputCls} font-mono`} placeholder="52261" />
            </label>
            <label className={labelCls}>
              Sequência inicial *
              <input name="seqInicio" required inputMode="numeric" className={`${inputCls} font-mono`} />
            </label>
            <label className={labelCls}>
              Sequência final *
              <input name="seqFim" required inputMode="numeric" className={`${inputCls} font-mono`} />
            </label>
            <div className="flex items-end">
              <button className={btnPrimary}>Cadastrar faixa</button>
            </div>
          </form>
        )}
      </Card>

      <p className="text-[12px] text-muted">
        Layout oficial SISAIH01 07/2026 validado por importação no SISAIH01 25.50.
      </p>
    </Shell>
  );
}
