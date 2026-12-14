"use client";
import { useActionState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorPaciente, SeletorProduto } from "@/components/ui/Seletores";
import { btnPrimary, FormFeedback, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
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

export function FormDispensa({ produtos, prescritores }: { produtos?: Prod[]; prescritores: { id: string; nome: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(dispensa, {});
  void produtos;
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Dispensação">
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Produto *</span>
        <SeletorProduto name="produtoId" modo="id" required placeholder="Buscar medicamento ou insumo…" />
      </div>
      <label className={labelCls}>Quantidade *<input name="quantidade" type="number" min={1} required className={inputCls} /></label>
      <div className={labelCls}>
        <span>Paciente (nome, CNS ou CPF) *</span>
        <SeletorPaciente name="busca" modo="busca" required placeholder="Buscar paciente…" />
      </div>
      <label className={`${labelCls} sm:col-span-2`}>
        Prescritor (obrigatório para controlados)
        <select name="prescritorId" defaultValue="" className={selectCls}>
          <option value="">—</option>
          {prescritores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
        </select>
      </label>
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
