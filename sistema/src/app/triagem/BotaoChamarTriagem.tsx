"use client";
import { useActionState } from "react";
import { btnSm, inputCls } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { chamarTriagem } from "./actions";

export function BotaoChamarTriagem({ id, localPadrao }: { id: string; localPadrao: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(chamarTriagem, {});
  return (
    <form action={acao} className="inline-flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="id" value={id} />
      <input
        name="local"
        defaultValue={localPadrao}
        placeholder="Sala"
        aria-label="Local da triagem"
        className={`${inputCls} !mt-0 !w-24 !py-1 !text-[12px]`}
      />
      <button disabled={p} className={btnSm}>
        {p ? "…" : "Chamar"}
      </button>
      {e.erro && (
        <span role="alert" className="text-[11px] text-bad">
          {e.erro}
        </span>
      )}
      {e.ok && (
        <span role="status" className="text-[11px] text-ok">
          {e.ok}
        </span>
      )}
    </form>
  );
}
