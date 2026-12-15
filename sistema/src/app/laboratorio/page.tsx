import { Acao, Card, Shell } from "@/components/Shell";
import { Abas, type AbaItem } from "@/components/ui/Abas";
import { Paginacao } from "@/components/ui/Paginacao";
import { Badge, btnPrimary, btnSm, EmptyState, inputCls, labelCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { formatarDataBr, hojeNoFuso } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exameDoDia, listarExames, listarExamesPaginado, modelosDosExames } from "@/server/laboratorio";
import { obterConfigMunicipio } from "@/server/municipio";
import { exigir, pode } from "@/server/rbac";
import { FormCancelar, FormColeta, FormEntrega, FormLaudoImagem, FormPedido, FormResultado, FormResultadoModelo } from "./Formularios";

export default async function Laboratorio({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; pagina?: string; aba?: string }>;
}) {
  const s = await exigirSessao();
  exigir(s.perfil, "lab:ler");
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const hoje = hojeNoFuso(fuso);
  const ator = comoAtor(s);
  const pagina = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);

  const [itens, dia, entregarPag] = await Promise.all([
    listarExames(db, ator, { pendentes: true }),
    exameDoDia(db, ator, hoje),
    listarExamesPaginado(db, ator, { aEntregar: true }, { pagina, porPagina: 30 }),
  ]);

  const paraColeta = itens.filter((x) => x.e.status === "SOLICITADO" && x.e.tipo === "LABORATORIAL");
  const paraResultado = itens.filter((x) => x.e.status === "COLETADO" && x.e.tipo === "LABORATORIAL");
  const paraImagem = itens.filter((x) => x.e.tipo === "IMAGEM" && (x.e.status === "SOLICITADO" || x.e.status === "COLETADO"));
  const modelos = await modelosDosExames(db, ator, paraResultado.map((x) => x.e.id));

  const q = (sp.q ?? "").trim().toLowerCase();
  const aEntregar = q
    ? entregarPag.itens.filter((x) => x.paciente.toLowerCase().includes(q) || x.e.nomeExame.toLowerCase().includes(q))
    : entregarPag.itens;

  const processa = pode(s.perfil, "lab:processar");

  const badgeCrit = (c: string) =>
    c === "URGENCIA" ? (
      <Badge variant="bad" className="ml-2">
        Urgência
      </Badge>
    ) : c === "GESTANTE" ? (
      <Badge variant="warn" className="ml-2">
        Gestante
      </Badge>
    ) : null;

  const abas: AbaItem[] = [
    {
      id: "entrega",
      rotulo: "Entrega de Resultados",
      contagem: entregarPag.total,
      conteudo: (
        <Card>
          <form className="mb-4 flex flex-wrap items-end gap-2" aria-label="Buscar resultados">
            <label className={`${labelCls} min-w-64 flex-1`}>
              Paciente ou exame
              <input name="q" defaultValue={sp.q ?? ""} placeholder="Filtrar nesta página por nome do paciente ou exame…" className={inputCls} />
            </label>
            <button className={btnPrimary}>Buscar</button>
          </form>

          {aEntregar.length === 0 ? (
            <EmptyState titulo="Nenhum resultado aguardando entrega" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                    <th className="px-3 py-2.5">Paciente / Exame</th>
                    <th className="px-3 py-2.5">Data</th>
                    <th className="px-3 py-2.5">Resultado</th>
                    <th className="px-3 py-2.5 text-center">Laudo</th>
                    {processa && <th className="px-3 py-2.5 text-center">Entrega</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {aEntregar.map(({ e, paciente }) => (
                    <tr key={e.id} className="hover:bg-surface-soft/50">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-ink">
                          {paciente}
                          {e.tipo === "IMAGEM" && (
                            <Badge variant="accent" className="ml-2">
                              Imagem
                            </Badge>
                          )}
                          {badgeCrit(e.criticidade)}
                        </div>
                        <div className="text-[12px] text-muted">{e.nomeExame}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-muted">
                        {formatarDataBr(e.criadoEm, fuso)}
                      </td>
                      <td className="px-3 py-2.5">
                        {e.resultado} {e.unidade}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <a href={`/imprimir/laudo/${e.id}`} target="_blank" className={btnSm}>
                          Imprimir laudo
                        </a>
                      </td>
                      {processa && (
                        <td className="px-3 py-2.5 text-center">
                          <FormEntrega id={e.id} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Paginacao
            pagina={pagina}
            porPagina={entregarPag.porPagina}
            total={entregarPag.total}
            basePath="/laboratorio"
            searchParams={{ q: sp.q, aba: "entrega" }}
          />
        </Card>
      ),
    },
    {
      id: "coleta",
      rotulo: "Aguardando Coleta",
      contagem: paraColeta.length,
      conteudo: (
        <Card>
          {paraColeta.length === 0 ? (
            <EmptyState titulo="Nenhum exame aguardando coleta" />
          ) : (
            <ul className="divide-y divide-hairline text-[13px]">
              {paraColeta.map(({ e, paciente }) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <span className="font-medium text-ink">{e.nomeExame}</span> · {paciente}
                    {badgeCrit(e.criticidade)}
                    <div className="mt-0.5 text-[12px] text-muted">
                      <a href={`/imprimir/exames/${e.cidadaoId}`} target="_blank" className="text-accent hover:underline">
                        Imprimir requisição
                      </a>
                    </div>
                  </div>
                  {processa && (
                    <div className="flex flex-wrap items-center gap-2">
                      <FormColeta id={e.id} />
                      <FormCancelar id={e.id} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      id: "digitacao",
      rotulo: "Digitação de Resultados",
      contagem: paraResultado.length,
      conteudo: (
        <Card>
          {paraResultado.length === 0 ? (
            <EmptyState titulo="Nenhum exame coletado aguardando resultado" />
          ) : (
            <ul className="divide-y divide-hairline text-[13px]">
              {paraResultado.map(({ e, paciente }) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="w-full sm:w-auto">
                    <span className="font-medium text-ink">{e.nomeExame}</span> · {paciente}
                    {badgeCrit(e.criticidade)}
                  </div>
                  {processa && (
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      {modelos.get(e.id) ? (
                        <FormResultadoModelo id={e.id} modelo={modelos.get(e.id)!} />
                      ) : (
                        <FormResultado id={e.id} />
                      )}
                      <FormCancelar id={e.id} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      id: "imagem",
      rotulo: "Imagem / Laudos",
      contagem: paraImagem.length,
      conteudo: (
        <Card>
          {paraImagem.length === 0 ? (
            <EmptyState titulo="Nenhum exame de imagem ou SADT aguardando laudo" />
          ) : (
            <ul className="divide-y divide-hairline text-[13px]">
              {paraImagem.map(({ e, paciente }) => (
                <li key={e.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-medium text-ink">{e.nomeExame}</span> · {paciente}
                      {badgeCrit(e.criticidade)}
                      <div className="mt-0.5 text-[12px] text-muted">
                        {e.prestadorDestino ? `Prestador: ${e.prestadorDestino} · ` : ""}
                        {e.dataPrevista ? `Previsto: ${e.dataPrevista.split("-").reverse().join("/")}${e.horaPrevista ? ` ${e.horaPrevista}` : ""} · ` : ""}
                        <a href={`/imprimir/exames/${e.cidadaoId}`} target="_blank" className="text-accent hover:underline">
                          Imprimir requisição
                        </a>
                      </div>
                    </div>
                    {processa && <FormCancelar id={e.id} />}
                  </div>
                  {processa && <FormLaudoImagem id={e.id} />}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ),
    },
    {
      id: "hoje",
      rotulo: "Pedidos de Hoje",
      contagem: dia.length,
      conteudo: (
        <Card>
          {dia.length === 0 ? (
            <EmptyState titulo="Nenhum pedido registrado hoje" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                    <th className="px-3 py-2.5">Paciente</th>
                    <th className="px-3 py-2.5 text-right">Exames</th>
                    <th className="px-3 py-2.5 text-right">Realizados</th>
                    <th className="px-3 py-2.5 text-right">Faltantes</th>
                    <th className="px-3 py-2.5 text-right">Cancelados</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {dia.map((g) => (
                    <tr key={g.cidadaoId}>
                      <td className="px-3 py-2.5 font-medium">{g.paciente}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{g.total}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ok">{g.realizados}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-warn">{g.faltantes}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-bad">{g.cancelados}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ),
    },
  ];

  return (
    <Shell titulo="Laboratório" subtitulo="Coleta de amostras, lançamento de resultados e entrega de laudos.">
      {pode(s.perfil, "lab:solicitar") && (
        <Acao titulo="Solicitar novo exame">
          <FormPedido />
        </Acao>
      )}
      <Abas abas={abas} abaInicial={sp.aba} />
    </Shell>
  );
}
