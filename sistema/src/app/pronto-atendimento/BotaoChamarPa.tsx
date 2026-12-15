"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { chamarPa } from "./actions";

export function BotaoChamarPa({ cidadaoId, localPadrao }: { cidadaoId: string; localPadrao: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(chamarPa, {});
  return (
    <form action={acao} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <input
        name="local"
        defaultValue={localPadrao || "Sala de Medicação"}
        placeholder="Sala de Medicação"
        aria-label="Local de atendimento"
        className="w-36 rounded-lg border border-hairline bg-card px-2 py-1 text-[12px]"
      />
      <button
        disabled={p}
        className="rounded-md border border-hairline bg-card px-2.5 py-1 text-[12px] font-medium text-ink shadow-xs hover:bg-surface-soft disabled:opacity-60"
      >
        {p ? "Chamando…" : "Chamar"}
      </button>
      {e.ok && <span role="status" className="text-[11px] text-ok">{e.ok}</span>}
      {e.erro && <span role="alert" className="text-[11px] text-bad">{e.erro}</span>}
    </form>
  );
}
