"use client";
import { useActionState, useCallback, useEffect, useState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorPaciente, SeletorProduto, type PacienteItem } from "@/components/ui/Seletores";
import { Badge, btnPrimary, btnSm, FormFeedback, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
import { TIPOS_ENTRADA } from "@/lib/domain/tipos-entrada";
import type { Estado } from "../pacientes/actions";
import { acerto, corrigir, dispensa, entrada, novoProduto } from "./actions";

type Prod = { id: string; nome: string };

export function FormProduto({ classes = [] }: { classes?: { codigo: string; nome: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(novoProduto, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Novo produto">
      <label className={`${labelCls} sm:col-span-2`}>Nome *<input name="nome" required className={inputCls} /></label>
      <label className={labelCls}>Unidade *<input name="unidade" required placeholder="CP, AMP…" className={inputCls} /></label>
      <label className="flex items-end gap-2 pb-2 text-[13px]"><input type="checkbox" name="controlado" />Controlado</label>
      <label className={`${labelCls} sm:col-span-2`}>
        Classe do produto
        <select name="classeCodigo" defaultValue="" className={selectCls}>
          <option value="">—</option>
          {classes.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}
        </select>
      </label>
      <label className={labelCls}>Concentração<input name="concentracao" maxLength={60} placeholder="500 mg" className={inputCls} /></label>
      <div className="sm:col-span-4 space-y-2"><FormFeedback estado={e} /><button disabled={p} className={btnPrimary}>Cadastrar produto</button></div>
    </FormSeguro>
  );
}

export function FormEntrada({ produtos, comValor = false }: { produtos?: Prod[]; comValor?: boolean }) {
  const [e, a, p] = useActionState<Estado, FormData>(entrada, {});
  void produtos;
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Entrada de estoque">
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Produto *</span>
        <SeletorProduto name="produtoId" modo="id" required placeholder="Digite o nome do medicamento ou insumo…" />
      </div>
      <label className={labelCls}>Lote *<input name="lote" required className={`${inputCls} font-mono`} /></label>
      <label className={labelCls}>Validade *<input name="validade" type="date" required className={inputCls} /></label>
      <label className={labelCls}>Quantidade *<input name="quantidade" type="number" min={1} required className={inputCls} /></label>
      {comValor && <label className={labelCls}>Valor unitário (R$)<input name="valorUnitario" inputMode="decimal" placeholder="0,00" className={inputCls} /></label>}
      <label className={labelCls}>
        Tipo de entrada
        <select name="tipoEntrada" defaultValue="" className={selectCls}>
          <option value="">—</option>
          {Object.entries(TIPOS_ENTRADA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <details className="sm:col-span-4 rounded-xl border border-hairline bg-surface-soft/50 p-3.5 text-[13px]">
        <summary className="cursor-pointer font-medium text-ink-secondary">Documento da entrada (obrigatório na compra: nota fiscal e fornecedor)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className={labelCls}>Nota fiscal nº<input name="notaFiscalNumero" maxLength={20} className={inputCls} /></label>
          <label className={labelCls}>Série<input name="notaFiscalSerie" maxLength={5} className={inputCls} /></label>
          <label className={labelCls}>Data da nota<input name="notaFiscalData" type="date" className={inputCls} /></label>
          <label className={labelCls}>Valor da nota (R$)<input name="notaFiscalValor" inputMode="decimal" className={inputCls} /></label>
          <label className={`${labelCls} sm:col-span-2`}>Fornecedor<input name="fornecedor" maxLength={120} className={inputCls} /></label>
          <label className={labelCls}>Empenho<input name="empenho" maxLength={30} className={inputCls} /></label>
          <label className={labelCls}>Processo licitatório<input name="processoLicitatorio" maxLength={40} className={inputCls} /></label>
          <label className={`${labelCls} sm:col-span-2`}>Fonte do recurso<input name="fonteRecurso" maxLength={60} className={inputCls} /></label>
        </div>
      </details>
      <div className="sm:col-span-4 space-y-2"><FormFeedback estado={e} /><button disabled={p} className={btnPrimary}>Registrar entrada</button></div>
    </FormSeguro>
  );
}

type ReceitaDispUI = {
  receitaId: string;
  emitidaEm: string;
  validaAte: string;
  vigente: boolean;
  prescritorId: string;
  prescritorNome: string;
  itens: {
    id: string;
    medicamento: string;
    produtoId: string | null;
    produtoNome: string | null;
    controlado: boolean;
    quantidade: number;
    dispensadoNaReceita: number;
    restante: number;
    posologia: string;
    frequenciaDuracao: string | null;
    proximaRetiradaEm: string | null;
    retiradaAntecipada: boolean;
  }[];
};

export function FormDispensa({ produtos, prescritores }: { produtos?: Prod[]; prescritores: { id: string; nome: string }[] }) {
  const [pacSel, setPacSel] = useState<PacienteItem | null>(null);
  const [receitas, setReceitas] = useState<ReceitaDispUI[]>([]);
  const [carregandoRec, setCarregandoRec] = useState(false);
  const [receitaId, setReceitaId] = useState("");
  const [prodBind, setProdBind] = useState<{ id: string; nome: string } | null>(null);
  const [quantidade, setQuantidade] = useState("");
  const [prescritorId, setPrescritorId] = useState("");
  const [duracaoDias, setDuracaoDias] = useState("");

  const [e, a, p] = useActionState<Estado, FormData>(async (prev, fd) => {
    const res = await dispensa(prev, fd);
    if (res.ok) {
      setReceitaId("");
      setProdBind(null);
      setQuantidade("");
      setPrescritorId("");
      setDuracaoDias("");
      setPacSel(null);
      setReceitas([]);
    }
    return res;
  }, {});
  void produtos;

  const aoSelecionarPac = useCallback((pac: PacienteItem | null) => {
    setPacSel(pac);
    setReceitaId("");
    setProdBind(null);
    if (pac) {
      setCarregandoRec(true);
    } else {
      setCarregandoRec(false);
      setReceitas([]);
    }
  }, []);

  useEffect(() => {
    if (!pacSel) return;
    const ctrl = new AbortController();
    fetch(`/api/receitas?cidadaoId=${encodeURIComponent(pacSel.id)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((dados: ReceitaDispUI[]) => setReceitas(dados))
      .catch(() => {})
      .finally(() => setCarregandoRec(false));
    return () => ctrl.abort();
  }, [pacSel]);

  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Dispensação">
      <input type="hidden" name="receitaId" value={receitaId} />
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Paciente (nome, CNS ou CPF) *</span>
        <SeletorPaciente name="busca" modo="busca" required onSelecionar={aoSelecionarPac} placeholder="Buscar paciente…" />
      </div>
      {prodBind ? (
        <div className={`${labelCls} sm:col-span-2`}>
          <span>Produto selecionado da receita *</span>
          <input type="hidden" name="produtoId" value={prodBind.id} />
          <div className="mt-1 flex items-center justify-between gap-2 rounded-xl border border-hairline bg-surface-soft px-3 py-2 text-[13px]">
            <span className="font-medium text-ink">{prodBind.nome}</span>
            <button
              type="button"
              onClick={() => {
                setProdBind(null);
                setReceitaId("");
              }}
              className="text-[12px] text-accent underline"
            >
              Trocar
            </button>
          </div>
        </div>
      ) : (
        <div className={`${labelCls} sm:col-span-2`}>
          <span>Produto *</span>
          <SeletorProduto name="produtoId" modo="id" required placeholder="Buscar medicamento ou insumo…" />
        </div>
      )}
      <label className={labelCls}>
        Quantidade *
        <input name="quantidade" type="number" min={1} required value={quantidade} onChange={(ev) => setQuantidade(ev.target.value)} className={inputCls} />
      </label>
      <label className={labelCls}>
        Duração do tratamento (dias)
        <input name="duracaoDias" type="number" min={1} max={365} placeholder="Ex.: 30" value={duracaoDias} onChange={(ev) => setDuracaoDias(ev.target.value)} className={inputCls} />
      </label>
      <label className={`${labelCls} sm:col-span-2`}>
        Prescritor (obrigatório para controlados)
        <select name="prescritorId" value={prescritorId} onChange={(ev) => setPrescritorId(ev.target.value)} className={selectCls}>
          <option value="">—</option>
          {prescritores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </label>

      {pacSel && (carregandoRec || receitas.length > 0) && (
        <div className="sm:col-span-4 rounded-xl border border-hairline bg-surface-soft/60 p-3 text-[12px]">
          <div className="mb-2 font-semibold text-ink-secondary">Receitas recentes de {pacSel.nome}</div>
          {carregandoRec ? (
            <p className="text-muted">Carregando receitas…</p>
          ) : (
            <div className="space-y-2.5">
              {receitas.slice(0, 5).map((r) => (
                <div key={r.receitaId} className="rounded-lg border border-hairline bg-card p-2.5">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span>Emitida em {r.emitidaEm.split("-").reverse().join("/")}</span>
                    <span>· válida até {r.validaAte.split("-").reverse().join("/")}</span>
                    <span>· Prescritor: {r.prescritorNome}</span>
                    {!r.vigente && <Badge variant="bad">Vencida</Badge>}
                  </div>
                  <ul className="divide-y divide-hairline">
                    {r.itens.map((it) => (
                      <li key={it.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                        <div>
                          <b>{it.produtoNome ?? it.medicamento}</b> · qtd. {it.quantidade}
                          {it.dispensadoNaReceita > 0 && <span className="text-muted"> (já retirado {it.dispensadoNaReceita})</span>}
                          <div className="text-[11px] text-muted">
                            {it.posologia}
                            {it.frequenciaDuracao ? ` · ${it.frequenciaDuracao}` : ""}
                          </div>
                          {it.retiradaAntecipada && it.proximaRetiradaEm && (
                            <span className="mt-0.5 inline-block text-[11px] font-semibold text-bad">
                              Alerta: próxima retirada prevista para {it.proximaRetiradaEm.split("-").reverse().join("/")}
                            </span>
                          )}
                        </div>
                        {it.produtoId ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReceitaId(r.receitaId);
                              setProdBind({ id: it.produtoId!, nome: it.produtoNome ?? it.medicamento });
                              setQuantidade(String(it.restante > 0 ? it.restante : it.quantidade));
                              setPrescritorId(r.prescritorId);
                            }}
                            className={btnSm}
                          >
                            Usar item
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted">Sem vínculo ao estoque</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="sm:col-span-4 space-y-2"><FormFeedback estado={e} /><button disabled={p} className={btnPrimary}>Dispensar (FEFO)</button></div>
    </FormSeguro>
  );
}

export type OpLote = { id: string; rotulo: string };

export function FormAcerto({ lotes }: { lotes: OpLote[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(acerto, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Acerto de estoque">
      <label className={`${labelCls} sm:col-span-2`}>Lote *<select name="loteId" required className={selectCls}>{lotes.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}</select></label>
      <label className={labelCls}>Quantidade contada *<input name="quantidadeContada" required inputMode="numeric" className={inputCls} /></label>
      <label className={labelCls}>
        Motivo
        <select name="motivo" className={selectCls} defaultValue="INVENTARIO">
          <option value="INVENTARIO">Inventário</option>
          <option value="PERDA">Perda</option>
          <option value="VENCIMENTO">Vencimento</option>
          <option value="AVARIA">Avaria</option>
          <option value="DOACAO">Doação</option>
          <option value="DEVOLUCAO">Devolução</option>
          <option value="ESTORNO_CONTROLADO">Estorno de controlado (exige observação)</option>
          <option value="OUTRO">Outro</option>
        </select>
      </label>
      <label className={`${labelCls} sm:col-span-3`}>Observação<input name="observacao" className={inputCls} /></label>
      <div className="flex items-end"><button disabled={p} className={btnPrimary}>Acertar saldo</button></div>
      <div className="sm:col-span-4"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}

export function FormCorrigirLote({ lotes }: { lotes: OpLote[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(corrigir, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Corrigir lote">
      <label className={`${labelCls} sm:col-span-2`}>Lote *<select name="loteId" required className={selectCls}>{lotes.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}</select></label>
      <label className={labelCls}>Nova validade<input name="novaValidade" type="date" className={inputCls} /></label>
      <label className={labelCls}>Novo nome do lote<input name="novoNome" maxLength={30} className={inputCls} /></label>
      <label className={`${labelCls} sm:col-span-3`}>Motivo da correção *<input name="observacao" required minLength={3} maxLength={200} className={inputCls} /></label>
      <div className="flex items-end"><button disabled={p} className={btnPrimary}>Corrigir lote</button></div>
      <div className="sm:col-span-4"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}
