import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { Abas, type AbaItem } from "@/components/ui/Abas";
import { Paginacao } from "@/components/ui/Paginacao";
import { AlertBanner, Badge, btnPrimary, btnSm, EmptyState, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { acesso, usuario } from "@/db/schema";
import { formatarDataHoraBr, hojeNoFuso } from "@/lib/domain/data-hora";
import { TIPOS_ENTRADA } from "@/lib/domain/tipos-entrada";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import {
  classesDeProduto,
  lotesDoEstabelecimento,
  movimentacoes,
  saldoPaginado,
  valorEstoqueAtivo,
} from "@/server/estoque";
import { obterConfigMunicipio } from "@/server/municipio";
import { pode } from "@/server/rbac";
import { alternarValorEstoque } from "./actions";
import { FormAcerto, FormCorrigirLote, FormDispensa, FormEntrada, FormProduto } from "./Formularios";

const reais = (v: number | string) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default async function Estoque({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; de?: string; ate?: string; classe?: string; pac?: string; pagina?: string; aba?: string }>;
}) {
  const s = await exigirSessao();
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const hoje = hojeNoFuso(fuso);
  const ator = comoAtor(s);
  const q = (sp.q ?? "").trim();
  const pagina = Math.max(1, Number.parseInt(sp.pagina ?? "1", 10) || 1);

  const de = /^\d{4}-\d{2}-\d{2}$/.test(sp.de ?? "") ? sp.de! : hoje;
  const ate = /^\d{4}-\d{2}-\d{2}$/.test(sp.ate ?? "") ? sp.ate! : hoje;

  const achadosPac = sp.pac?.trim() ? await buscarCidadaos(db, ator, sp.pac) : [];
  const pacienteId = achadosPac.length === 1 ? achadosPac[0].id : undefined;

  const [classes, comValor, movs, lotes, prescritores] = await Promise.all([
    classesDeProduto(db, ator),
    valorEstoqueAtivo(db, ator),
    movimentacoes(db, ator, { de, ate, cidadaoId: pacienteId }),
    lotesDoEstabelecimento(db, ator),
    db
      .selectDistinct({ id: usuario.id, nome: usuario.nome })
      .from(usuario)
      .innerJoin(acesso, eq(acesso.usuarioId, usuario.id))
      .where(
        and(
          eq(usuario.ativo, true),
          isNull(usuario.excluidoEm),
          eq(acesso.estabelecimentoId, s.estabelecimentoId),
          isNull(acesso.excluidoEm),
          or(inArray(acesso.perfil, ["MEDICO", "ENFERMEIRO", "ADMIN"]), sql`${usuario.cbo} ~ '^(22|251|322)'`),
        ),
      )
      .orderBy(asc(usuario.nome)),
  ]);

  const classeSel = classes.some((c) => c.codigo === sp.classe) ? sp.classe : undefined;
  const saldos = await saldoPaginado(db, ator, { classeCodigo: classeSel, q: q || undefined }, { pagina, porPagina: 40 });
  const itens = saldos.itens;
  const nomeClasse = new Map(classes.map((c) => [c.codigo, c.nome]));
  const escreve = pode(s.perfil, "estoque:escrever");

  const opLotes = lotes.map((l) => ({
    id: l.id,
    rotulo: `${l.produto} · lote ${l.lote} · val. ${l.validade} · saldo ${l.quantidade}`,
  }));

  const abas: AbaItem[] = [
    {
      id: "saldo",
      rotulo: "Saldo em Estoque",
      contagem: saldos.total,
      conteudo: (
        <Card>
          <form className="mb-4 flex flex-wrap gap-2" aria-label="Filtrar estoque">
            <input
              name="q"
              defaultValue={q}
              placeholder="Buscar produto pelo nome…"
              aria-label="Buscar produto"
              className={`${inputCls} !mt-0 min-w-60 flex-1`}
            />
            <select name="classe" defaultValue={classeSel ?? ""} aria-label="Classe do produto" className={`${selectCls} !mt-0 !w-56`}>
              <option value="">Todas as classes</option>
              {classes.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.nome}
                </option>
              ))}
            </select>
            <button className={btnPrimary}>Filtrar</button>
          </form>

          {itens.length === 0 ? (
            <EmptyState titulo={q ? "Nenhum produto encontrado" : "Nenhum produto cadastrado"} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                    <th className="px-3 py-2.5">Produto</th>
                    <th className="px-3 py-2.5 text-right">Saldo válido</th>
                    <th className="px-3 py-2.5 text-right">Vencido</th>
                    <th className="px-3 py-2.5 text-right">Próx. validade</th>
                    {comValor && <th className="px-3 py-2.5 text-right">Valor (R$)</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {itens.map((i) => (
                    <tr key={i.produtoId} className="hover:bg-surface-soft/50">
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-ink">
                          {i.nome}
                          {i.concentracao ? ` ${i.concentracao}` : ""}
                        </span>
                        {i.classeCodigo && nomeClasse.get(i.classeCodigo) && (
                          <span className="ml-2 text-[12px] text-muted">{nomeClasse.get(i.classeCodigo)}</span>
                        )}
                        {i.controlado && (
                          <Badge variant="warn" className="ml-2">
                            Controlado
                          </Badge>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium">
                        {i.total} {i.unidade}
                      </td>
                      <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${i.vencido ? "font-semibold text-bad" : "text-muted"}`}>
                        {i.vencido}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[12px] text-muted">{i.proxVencimento ?? "—"}</td>
                      {comValor && (
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {i.valor === null ? <span className="text-muted">—</span> : reais(i.valor)}
                          {i.lotesSemCusto > 0 && i.valor !== null && (
                            <span title={`${i.lotesSemCusto} lote(s) sem custo informado`} className="ml-1 text-[11px] text-muted">
                              *
                            </span>
                          )}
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
            porPagina={saldos.porPagina}
            total={saldos.total}
            basePath="/estoque"
            searchParams={{ q: q || undefined, classe: classeSel, aba: "saldo" }}
          />
        </Card>
      ),
    },
    {
      id: "movimentacoes",
      rotulo: "Movimentações",
      contagem: movs.length,
      conteudo: (
        <Card>
          <form className="mb-4 flex flex-wrap items-end gap-3" aria-label="Filtrar movimentações">
            <input type="hidden" name="aba" value="movimentacoes" />
            <label className={labelCls}>
              De
              <input type="date" name="de" defaultValue={de} className={inputCls} />
            </label>
            <label className={labelCls}>
              Até
              <input type="date" name="ate" defaultValue={ate} className={inputCls} />
            </label>
            <label className={`${labelCls} min-w-56 flex-1`}>
              Paciente (nome, CNS ou CPF)
              <input name="pac" defaultValue={sp.pac ?? ""} className={inputCls} />
            </label>
            <button className={btnPrimary}>Buscar</button>
          </form>

          {sp.pac?.trim() && achadosPac.length !== 1 && (
            <AlertBanner tipo="erro" role="alert" className="mb-3">
              {achadosPac.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF."}
            </AlertBanner>
          )}
          {pacienteId && <p className="mb-3 text-[13px] text-muted">Movimentações de {achadosPac[0].nome} no período.</p>}

          {movs.length === 0 ? (
            <EmptyState titulo="Nenhuma movimentação no período" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                    <th className="px-3 py-2.5">Data</th>
                    <th className="px-3 py-2.5">Tipo</th>
                    <th className="px-3 py-2.5">Produto</th>
                    <th className="px-3 py-2.5">Lote</th>
                    <th className="px-3 py-2.5 text-right">Qtd</th>
                    {comValor && <th className="px-3 py-2.5 text-right">Valor (R$)</th>}
                    <th className="px-3 py-2.5">Paciente / Documento</th>
                    <th className="px-3 py-2.5">Responsável</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {movs.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2 font-mono text-[12px] tabular-nums text-muted">{formatarDataHoraBr(m.em, fuso)}</td>
                      <td className="px-3 py-2 capitalize">{m.tipo.replace("_", " ").toLowerCase()}</td>
                      <td className="px-3 py-2 font-medium">{m.produto}</td>
                      <td className="px-3 py-2 font-mono text-[12px]">{m.lote}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{m.quantidade}</td>
                      {comValor && (
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {m.valorUnitario === null ? <span className="text-muted">—</span> : reais(m.quantidade * Number(m.valorUnitario))}
                        </td>
                      )}
                      <td className="px-3 py-2 text-muted">
                        {m.paciente ??
                          m.motivo ??
                          ([m.tipoEntrada && TIPOS_ENTRADA[m.tipoEntrada as keyof typeof TIPOS_ENTRADA], m.notaFiscalNumero && `NF ${m.notaFiscalNumero}`, m.fornecedor]
                            .filter(Boolean)
                            .join(" · ") || "—")}
                      </td>
                      <td className="px-3 py-2 text-muted">{m.responsavel}</td>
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

  if (escreve) {
    abas.push(
      {
        id: "dispensacao",
        rotulo: "Dispensação",
        conteudo: (
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">Dispensação ao paciente (critério FEFO — primeiro a vencer, primeiro a sair)</h2>
            <FormDispensa prescritores={prescritores} />
          </Card>
        ),
      },
      {
        id: "lotes",
        rotulo: "Entradas e Lotes",
        conteudo: (
          <div className="space-y-5">
            <Card>
              <h2 className="mb-3 text-[15px] font-semibold text-ink">Entrada de lote</h2>
              <FormEntrada comValor={comValor} />
            </Card>
            {opLotes.length > 0 && (
              <>
                <Card>
                  <h2 className="mb-3 text-[15px] font-semibold text-ink">Acerto de estoque</h2>
                  <FormAcerto lotes={opLotes} />
                </Card>
                <Card>
                  <h2 className="mb-3 text-[15px] font-semibold text-ink">Corrigir validade ou nome do lote</h2>
                  <FormCorrigirLote lotes={opLotes} />
                </Card>
              </>
            )}
          </div>
        ),
      },
      {
        id: "cadastro",
        rotulo: "Novo Produto",
        conteudo: (
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">Cadastrar novo produto ou medicamento</h2>
            <FormProduto classes={classes} />
          </Card>
        ),
      },
    );
  }

  return (
    <Shell
      titulo="Estoque e Farmácia"
      subtitulo="Saldos por lote com validade FEFO, dispensação, custeio e movimentações."
      acoes={
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/estoque/pedidos" className={btnSm}>
            Pedidos de distribuição
          </Link>
          <Link href="/estoque/balanco" className={btnSm}>
            Balanço de estoque
          </Link>
          {pode(s.perfil, "usuario:gerir") && (
            <form action={alternarValorEstoque}>
              <input type="hidden" name="ativar" value={comValor ? "0" : "1"} />
              <button className={btnSm}>Custeio R$: {comValor ? "Ativo (desativar)" : "Desativado (ativar)"}</button>
            </form>
          )}
        </div>
      }
    >
      <Abas abas={abas} abaInicial={sp.aba} />
    </Shell>
  );
}
