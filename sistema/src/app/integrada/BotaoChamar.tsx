"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { chamar } from "./actions";

/** Chamar para o consultório: o local vem preenchido com o da última chamada do profissional, como no SIGSS. */
export function BotaoChamar({ id, localPadrao }: { id: string; localPadrao: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(chamar, {});
  return (
    <form action={acao} className="flex items-center justify-center gap-1">
      <input type="hidden" name="id" value={id} />
      <input name="local" defaultValue={localPadrao} placeholder="Consultório" aria-label="Local de atendimento" className="w-24 rounded-lg border border-hairline bg-card px-1 py-0.5 text-[12px]" />
      <button disabled={p} className="rounded-md border border-hairline bg-card px-2.5 py-1 text-[12px] font-medium text-ink shadow-xs hover:bg-surface-soft disabled:opacity-60">🎤 Chamar</button>
      {e.erro && <span role="alert" className="text-[11px] text-bad">{e.erro}</span>}
      {e.ok && <span role="status" className="text-[11px] text-ok">{e.ok}</span>}
    </form>
  );
}
