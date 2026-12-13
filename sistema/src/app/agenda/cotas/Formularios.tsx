"use client";
import { useActionState } from "react";
import type { Estado } from "../../pacientes/actions";
import { novaCota } from "./actions";

const campo = "mt-0.5 block w-full border border-[#9fb6cc] bg-white px-1 py-0.5 text-[12px]";

export function FormCota({ unidades, hoje }: { unidades: { id: string; nome: string }[]; hoje: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(novaCota, {});
  return (
    <form action={acao} className="grid gap-x-3 gap-y-2 sm:grid-cols-6" aria-label="Nova cota">
      <label className="sm:col-span-2">Unidade de destino *<select name="destinoId" required className={campo}>{unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
      <label className="sm:col-span-2">Unidade de origem<select name="origemId" defaultValue="" className={campo}><option value="">Qualquer unidade</option>{unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</select></label>
      <label>Início *<input name="inicio" type="date" required defaultValue={hoje} className={campo} /></label>
      <label>Fim *<input name="fim" type="date" required defaultValue={hoje} className={campo} /></label>
      <label>Quantidade *<input name="quantidade" inputMode="numeric" required className={campo} /></label>
      <label className="flex items-end gap-1 pb-1"><input type="checkbox" name="bloqueia" />Bloquear quando esgotar</label>
      <label className="sm:col-span-2">Observação<input name="observacao" maxLength={200} className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className="border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-[12px] text-white disabled:opacity-60">Criar cota</button></div>
      <div className="sm:col-span-6">{e.erro && <p role="alert" className="text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-ok">{e.ok}</p>}</div>
    </form>
  );
}
