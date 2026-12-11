"use client";
import { useActionState } from "react";
import type { Estado } from "../../pacientes/actions";
import { pedir } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";

export function FormPedido({ unidades, produtos }: { unidades: { id: string; nome: string }[]; produtos: { id: string; nome: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(pedir, {});
  return (
    <form action={a} className="grid gap-3" aria-label="Novo pedido de distribuição">
      <label className={rot}>Pedir a<select name="fornecedorId" required className={campo}>{unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[3fr_1fr]">
          <label className={rot}>Produto{i === 0 ? " *" : ""}<select name="produtoId" required={i === 0} className={campo}><option value="">—</option>{produtos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
          <label className={rot}>Quantidade<input name="quantidade" type="number" min={1} className={campo} /></label>
        </div>))}
      <label className={rot}>Observação<input name="observacao" className={campo} /></label>
      {e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}
      <div><button disabled={p} className={btn}>Enviar pedido</button></div>
    </form>
  );
}
