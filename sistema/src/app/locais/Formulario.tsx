"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { gravarLocal } from "./actions";

const campo = "mt-0.5 block rounded-lg border border-hairline bg-card bg-white px-1 py-0.5 text-[12px]";

export function FormLocal() {
  const [e, acao, p] = useActionState<Estado, FormData>(gravarLocal, {});
  return (
    <form action={acao} className="flex flex-wrap items-end gap-3" aria-label="Novo local">
      <label>Local (como é digitado na chamada) *<input name="nome" required maxLength={60} placeholder="Consultório 2" className={`${campo} w-56`} /></label>
      <label>Cor *<input name="cor" type="color" required defaultValue="#3f74a8" className={`${campo} h-7 w-14 p-0`} /></label>
      <button disabled={p} className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60">Gravar</button>
      <div className="basis-full">{e.erro && <p role="alert" className="text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-ok">{e.ok}</p>}</div>
    </form>
  );
}
