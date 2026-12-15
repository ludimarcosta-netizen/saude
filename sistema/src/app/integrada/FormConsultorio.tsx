"use client";
import { useActionState } from "react";
import { btnSmPrimary, inputCls } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { definirConsultorio } from "./actions";

export function FormConsultorio({ localAtual, locais = [] }: { localAtual: string; locais?: string[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(definirConsultorio, {});
  return (
    <form action={acao} className="flex flex-wrap items-center gap-2 border-t border-hairline bg-surface-soft/50 px-3 py-2 text-[12px]" aria-label="Meu consultório ou sala atual">
      <label className="flex items-center gap-2 font-medium text-ink-secondary">
        Meu consultório/sala atual:
        <input
          name="local"
          key={localAtual}
          defaultValue={localAtual}
          maxLength={60}
          list="consultorios-unidade"
          placeholder="Ex.: Consultório 1"
          className={`${inputCls} !mt-0 !w-44 !py-1 !text-[12px]`}
        />
      </label>
      <datalist id="consultorios-unidade">
        {locais.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <button disabled={p} className={btnSmPrimary}>
        {p ? "Salvando…" : "Definir sala"}
      </button>
      {e.ok && <span role="status" className="text-[12px] text-ok">{e.ok}</span>}
      {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}
    </form>
  );
}
