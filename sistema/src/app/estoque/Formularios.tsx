"use client";
import { useActionState } from "react";
import { TIPOS_ENTRADA } from "@/lib/domain/tipos-entrada";
import type { Estado } from "../pacientes/actions";
import { acerto, corrigir, dispensa, entrada, novoProduto } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
type Prod = { id: string; nome: string };
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}
function Select({ produtos }: { produtos: Prod[] }) {
  return <select name="produtoId" required className={campo}>{produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>;
}

export function FormProduto({ classes = [] }: { classes?: { codigo: string; nome: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(novoProduto, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Novo produto">
      <label className={`${rot} sm:col-span-2`}>Nome<input name="nome" required className={campo} /></label>
      <label className={rot}>Unidade<input name="unidade" required placeholder="CP, AMP…" className={campo} /></label>
      <label className="flex items-end gap-2 pb-2 text-[14px]"><input type="checkbox" name="controlado" />Controlado</label>
      <label className={`${rot} sm:col-span-2`}>Classe do produto<select name="classeCodigo" defaultValue="" className={campo}><option value="">—</option>{classes.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></label>
      <label className={rot}>Concentração<input name="concentracao" maxLength={60} placeholder="500 mg" className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Cadastrar produto</button></div>
    </form>
  );
}
export function FormEntrada({ produtos, comValor = false }: { produtos: Prod[]; comValor?: boolean }) {
  const [e, a, p] = useActionState<Estado, FormData>(entrada, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Entrada de estoque">
      <label className={`${rot} sm:col-span-2`}>Produto<Select produtos={produtos} /></label>
      <label className={rot}>Lote<input name="lote" required className={campo} /></label>
      <label className={rot}>Validade<input name="validade" type="date" required className={campo} /></label>
      <label className={rot}>Quantidade<input name="quantidade" type="number" min={1} required className={campo} /></label>
      {comValor && <label className={rot}>Valor unitário (R$)<input name="valorUnitario" inputMode="decimal" placeholder="0,00" className={campo} /></label>}
      <label className={rot}>Tipo de entrada<select name="tipoEntrada" defaultValue="" className={campo}><option value="">—</option>{Object.entries(TIPOS_ENTRADA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <details className="sm:col-span-4 rounded-xl bg-black/[.04] p-3 text-[14px]"><summary className="cursor-pointer text-muted">Documento da entrada (obrigatório na compra: nota fiscal e fornecedor)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label className={rot}>Nota fiscal nº<input name="notaFiscalNumero" maxLength={20} className={campo} /></label>
          <label className={rot}>Série<input name="notaFiscalSerie" maxLength={5} className={campo} /></label>
          <label className={rot}>Data da nota<input name="notaFiscalData" type="date" className={campo} /></label>
          <label className={rot}>Valor da nota (R$)<input name="notaFiscalValor" inputMode="decimal" className={campo} /></label>
          <label className={`${rot} sm:col-span-2`}>Fornecedor<input name="fornecedor" maxLength={120} className={campo} /></label>
          <label className={rot}>Empenho<input name="empenho" maxLength={30} className={campo} /></label>
          <label className={rot}>Processo licitatório<input name="processoLicitatorio" maxLength={40} className={campo} /></label>
          <label className={`${rot} sm:col-span-2`}>Fonte do recurso<input name="fonteRecurso" maxLength={60} className={campo} /></label>
        </div></details>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Registrar entrada</button></div>
    </form>
  );
}
export function FormDispensa({ produtos, prescritores }: { produtos: Prod[]; prescritores: { id: string; nome: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(dispensa, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Dispensação">
      <label className={`${rot} sm:col-span-2`}>Produto<Select produtos={produtos} /></label>
      <label className={rot}>Quantidade<input name="quantidade" type="number" min={1} required className={campo} /></label>
      <label className={rot}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Prescritor (obrigatório para controlados)<select name="prescritorId" defaultValue="" className={campo}><option value="">—</option>{prescritores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Dispensar</button></div>
    </form>
  );
}

export type OpLote = { id: string; rotulo: string };
export function FormAcerto({ lotes }: { lotes: OpLote[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(acerto, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Acerto de estoque">
      <label className={`${rot} sm:col-span-2`}>Lote<select name="loteId" required className={campo}>{lotes.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}</select></label>
      <label className={rot}>Quantidade contada<input name="quantidadeContada" required inputMode="numeric" className={campo} /></label>
      <label className={rot}>Motivo<select name="motivo" className={campo} defaultValue="INVENTARIO"><option value="INVENTARIO">Inventário</option><option value="PERDA">Perda</option><option value="VENCIMENTO">Vencimento</option><option value="AVARIA">Avaria</option><option value="DOACAO">Doação</option><option value="DEVOLUCAO">Devolução</option><option value="ESTORNO_CONTROLADO">Estorno de controlado (exige observação)</option><option value="OUTRO">Outro</option></select></label>
      <label className={`${rot} sm:col-span-3`}>Observação<input name="observacao" className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className={btn}>Acertar saldo</button></div>
      <div className="sm:col-span-4"><Msg e={e} /></div>
    </form>
  );
}

/** Corrige validade e/ou nome do lote sem mexer na quantidade. */
export function FormCorrigirLote({ lotes }: { lotes: OpLote[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(corrigir, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Corrigir lote">
      <label className={`${rot} sm:col-span-2`}>Lote<select name="loteId" required className={campo}>{lotes.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}</select></label>
      <label className={rot}>Nova validade<input name="novaValidade" type="date" className={campo} /></label>
      <label className={rot}>Novo nome do lote<input name="novoNome" maxLength={30} className={campo} /></label>
      <label className={`${rot} sm:col-span-3`}>Motivo da correção *<input name="observacao" required minLength={3} maxLength={200} className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className={btn}>Corrigir lote</button></div>
      <div className="sm:col-span-4"><Msg e={e} /></div>
    </form>
  );
}
