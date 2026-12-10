"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { chamar, emitir, encerrar } from "./actions";

const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
const mini = "rounded-full bg-black/[.06] px-3 py-1 text-[13px]";
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}
export function FormEmitir() {
  const [e, a, p] = useActionState<Estado, FormData>(emitir, {});
  return (
    <form action={a} className="flex flex-wrap items-center gap-3" aria-label="Emitir senha">
      <button name="prioridade" value="0" disabled={p} className={btn}>Senha normal</button>
      <button name="prioridade" value="1" disabled={p} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Senha prioritária</button>
      <Msg e={e} />
    </form>
  );
}
export function FormChamar() {
  const [e, a, p] = useActionState<Estado, FormData>(chamar, {});
  return (
    <form action={a} className="flex flex-wrap items-end gap-3" aria-label="Chamar próxima">
      <label className="text-[13px] text-muted">Guichê<input name="guiche" required maxLength={20} defaultValue="1" className="mt-1 block w-24 rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
      <button disabled={p} className={btn}>Chamar próxima</button>
      <Msg e={e} />
    </form>
  );
}
export function FormEncerrar({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(encerrar, {});
  return (
    <form action={a} className="flex items-center gap-2"><input type="hidden" name="id" value={id} />
      <button name="desfecho" value="ATENDIDA" disabled={p} className={mini}>Atendida</button>
      <button name="desfecho" value="AUSENTE" disabled={p} className={mini}>Ausente</button>
      {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}</form>
  );
}
