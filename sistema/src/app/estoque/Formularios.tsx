"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { acerto, dispensa, entrada, novoProduto } from "./actions";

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

export function FormProduto() {
  const [e, a, p] = useActionState<Estado, FormData>(novoProduto, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Novo produto">
      <label className={`${rot} sm:col-span-2`}>Nome<input name="nome" required className={campo} /></label>
      <label className={rot}>Unidade<input name="unidade" required placeholder="CP, AMP…" className={campo} /></label>
      <label className="flex items-end gap-2 pb-2 text-[14px]"><input type="checkbox" name="controlado" />Controlado</label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Cadastrar produto</button></div>
    </form>
  );
}
export function FormEntrada({ produtos }: { produtos: Prod[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(entrada, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Entrada de estoque">
      <label className={`${rot} sm:col-span-2`}>Produto<Select produtos={produtos} /></label>
      <label className={rot}>Lote<input name="lote" required className={campo} /></label>
      <label className={rot}>Validade<input name="validade" type="date" required className={campo} /></label>
      <label className={rot}>Quantidade<input name="quantidade" type="number" min={1} required className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Registrar entrada</button></div>
    </form>
  );
}
export function FormDispensa({ produtos }: { produtos: Prod[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(dispensa, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Dispensação">
      <label className={`${rot} sm:col-span-2`}>Produto<Select produtos={produtos} /></label>
      <label className={rot}>Quantidade<input name="quantidade" type="number" min={1} required className={campo} /></label>
      <label className={rot}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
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
      <label className={rot}>Motivo<select name="motivo" className={campo} defaultValue="INVENTARIO"><option value="INVENTARIO">Inventário</option><option value="PERDA">Perda</option><option value="VENCIMENTO">Vencimento</option><option value="AVARIA">Avaria</option><option value="DOACAO">Doação</option><option value="OUTRO">Outro</option></select></label>
      <label className={`${rot} sm:col-span-3`}>Observação<input name="observacao" className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className={btn}>Acertar saldo</button></div>
      <div className="sm:col-span-4"><Msg e={e} /></div>
    </form>
  );
}
