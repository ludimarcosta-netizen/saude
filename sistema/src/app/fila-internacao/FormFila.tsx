"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { incluir } from "./actions";

export function FormFila() {
  const [e, acao, p] = useActionState<Estado, FormData>(incluir, {});
  const campo = "mt-0.5 block w-full rounded-lg border border-hairline bg-card bg-white px-1.5 py-1 text-[13px]";
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Incluir na fila de internação">
      <label className="sm:col-span-2">Usuário do Serviço (nome, CNS ou CPF) *<input name="busca" required className={campo} /></label>
      <label className="sm:col-span-2">Observação<input name="observacao" maxLength={500} className={campo} /></label>
      <label className="flex items-center gap-1"><input type="checkbox" name="emObservacao" />Em observação</label>
      <div className="sm:col-span-3">{e.erro ? <p role="alert" className="text-bad">{e.erro}</p> : e.ok ? <p role="status" className="text-ok">{e.ok}</p> : null}</div>
      <button disabled={p} className="w-fit rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60">Incluir</button>
    </form>
  );
}
