import Link from "next/link";
import { Acao, Card, Shell } from "@/components/Shell";
import { Paginacao } from "@/components/ui/Paginacao";
import { AlertBanner, Badge, btnPrimary, btnSecondary, btnSm, EmptyState, labelCls, selectCls, inputCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { formatarDataNoFuso, formatarHoraNoFuso, hojeNoFuso } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { obterConfigMunicipio } from "@/server/municipio";
import { pode } from "@/server/rbac";
import { executoresDaUnidade, listarFilas, listarSolicitacoes, nomesProcedimentos, SITUACOES, TIPOS_FILA } from "@/server/recepcao";
import { AcoesLinhaRecepcao } from "./AcoesLinhaRecepcao";
import { FormSolicitacao } from "./Formularios";

export const dynamic = "force-dynamic";

const badgePorSituacao = (sit: string): "warn" | "accent" | "bad" | "ok" | "neutral" => {
  if (sit === "SOLICITADO") return "warn";
  if (sit === "AGENDADO") return "accent";
  if (sit === "AGUARDANDO") return "bad";
  if (sit === "ATENDIDO") return "ok";
  return "neutral";
};

type SP = { de?: string; ate?: string; por?: string; tipo?: string; filaId?: string; situacao?: string; pagina?: string; erro?: string };

export default async function Recepcao({ searchParams }: { searchParams: Promise<SP> }) {
  const s = await exigirSessao();
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const hoje = hojeNoFuso(fuso);
  const ator = comoAtor(s);
  const pagina = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);
  const escreve = pode(s.perfil, "agenda:escrever");
  const chama = pode(s.perfil, "fila:chamar");

  const [filas, r] = await Promise.all([
    listarFilas(db, ator),
    listarSolicitacoes(db, ator, {
      ...sp,
      por: sp.por === "agendamento" ? "agendamento" : "solicitacao",
      pagina,
      porPagina: 50,
    }).catch((e: Error) => ({ erro: e.message })),
  ]);

  const [nomes, executores] = escreve
    ? await Promise.all([nomesProcedimentos(db, filas.flatMap((f) => f.procedimentos)), executoresDaUnidade(db, ator)])
    : [{}, []];

  const qs = new URLSearchParams(
    Object.entries({ de: sp.de, ate: sp.ate, por: sp.por, tipo: sp.tipo, filaId: sp.filaId, situacao: sp.situacao })
      .filter(([, v]) => v) as [string, string][],
  ).toString();
  const volta = `/recepcao${qs ? `?${qs}` : ""}`;
  const erro = sp.erro ?? ("erro" in r ? r.erro : "");

  return (
    <Shell
      titulo="Recepção"
      subtitulo="Solicitações de serviço por fila da unidade, agendamento, chegada e chamado em painel."
      acoes={
        <>
          <Link className={btnSm} href="/painel-recepcao">
            Painel da Recepção
          </Link>
          <a className={btnSm} target="_blank" rel="noreferrer" href={`/imprimir/recepcao${qs ? `?${qs}` : ""}`}>
            Imprimir lista
          </a>
        </>
      }
    >
      <Card className="mb-5">
        <form className="mb-4 grid gap-3 sm:grid-cols-6" aria-label="Filtros">
          <label className={labelCls}>
            Filtrar por
            <select name="por" defaultValue={sp.por ?? "solicitacao"} className={selectCls}>
              <option value="solicitacao">Data da solicitação</option>
              <option value="agendamento">Data do agendamento</option>
            </select>
          </label>
          <label className={labelCls}>
            Inicial
            <input type="date" name="de" defaultValue={"erro" in r ? hoje : r.de} className={inputCls} />
          </label>
          <label className={labelCls}>
            Final
            <input type="date" name="ate" defaultValue={"erro" in r ? hoje : r.ate} className={inputCls} />
          </label>
          <label className={labelCls}>
            Tipo de fila
            <select name="tipo" defaultValue={sp.tipo ?? ""} className={selectCls}>
              <option value="">Todos</option>
              {Object.entries(TIPOS_FILA).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            Fila
            <select name="filaId" defaultValue={sp.filaId ?? ""} className={selectCls}>
              <option value="">Todas</option>
              {filas.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            Situação
            <select name="situacao" defaultValue={sp.situacao ?? ""} className={selectCls}>
              <option value="">Todas</option>
              {Object.entries(SITUACOES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-6 flex items-center gap-2">
            <button className={btnPrimary}>Buscar</button>
            <Link href="/recepcao" className={btnSecondary}>
              Limpar filtros
            </Link>
          </div>
        </form>

        {erro && (
          <AlertBanner tipo="erro" role="alert" className="mb-4">
            {erro}
          </AlertBanner>
        )}

        {!("erro" in r) && (
          <>
            {r.resumo.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {r.resumo.map((x) => (
                  <Badge key={x.situacao} variant={badgePorSituacao(x.situacao)}>
                    {SITUACOES[x.situacao as keyof typeof SITUACOES]}: {x.n}
                  </Badge>
                ))}
              </div>
            )}

            {r.itens.length === 0 ? (
              <EmptyState titulo="Nenhuma solicitação no período" descricao="Ajuste os filtros ou registre uma nova solicitação abaixo." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                      <th className="px-3 py-2.5">Solicitação</th>
                      <th className="px-3 py-2.5">Paciente</th>
                      <th className="px-3 py-2.5">Fila / Procedimento</th>
                      <th className="px-3 py-2.5">Agendamento</th>
                      <th className="px-3 py-2.5">Situação</th>
                      <th className="px-3 py-2.5">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {r.itens.map(({ s: x, fila, cor: c, paciente, proc }) => (
                      <tr key={x.id} className="align-top transition hover:bg-surface-soft/50">
                        <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-muted">
                          {formatarDataNoFuso(x.solicitadoEm, fuso).split("-").reverse().join("/")}{" "}
                          {formatarHoraNoFuso(x.solicitadoEm, fuso)}
                        </td>
                        <td className="px-3 py-2.5">
                          <Link href={`/pacientes/${x.cidadaoId}`} className="font-medium text-ink hover:text-accent hover:underline">
                            {paciente}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c ?? "#94a3b8" }} />
                            {fila}
                          </span>
                          {x.procedimento && (
                            <div className="mt-0.5 text-[12px] text-muted">
                              <span className="font-mono">{x.procedimento}</span> {proc}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-muted">
                          {x.agendamentoData ? x.agendamentoData.split("-").reverse().join("/") : "—"}{" "}
                          {x.agendamentoHora ?? ""}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant={badgePorSituacao(x.situacao)}>
                            {SITUACOES[x.situacao as keyof typeof SITUACOES]}
                          </Badge>
                          {x.chamadaLocal && x.situacao === "AGUARDANDO" && (
                            <div className="mt-1 text-[11px] text-muted">Chamado: {x.chamadaLocal}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <AcoesLinhaRecepcao
                            id={x.id}
                            volta={volta}
                            paciente={paciente}
                            situacao={x.situacao}
                            temProcedimento={!!x.procedimento}
                            executores={executores}
                            escreve={escreve}
                            chama={chama}
                            hoje={hoje}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Paginacao
              pagina={pagina}
              porPagina={r.porPagina ?? 50}
              total={r.total ?? r.itens.length}
              basePath="/recepcao"
              searchParams={{
                de: sp.de,
                ate: sp.ate,
                por: sp.por,
                tipo: sp.tipo,
                filaId: sp.filaId,
                situacao: sp.situacao,
              }}
            />
          </>
        )}
      </Card>

      {escreve && (
        <Acao titulo="Registrar nova solicitação">
          {filas.some((f) => f.ativo) ? (
            <FormSolicitacao
              filas={filas
                .filter((f) => f.ativo)
                .map((f) => ({ id: f.id, nome: f.nome, tipo: f.tipo, procedimentos: f.procedimentos }))}
              nomes={nomes}
              hoje={hoje}
            />
          ) : (
            <p className="text-[13px] text-muted">
              Nenhuma fila ativa. Cadastre em{" "}
              <Link href="/recepcao/filas" className="text-accent underline">
                Cadastro de Fila
              </Link>
              .
            </p>
          )}
        </Acao>
      )}
    </Shell>
  );
}
