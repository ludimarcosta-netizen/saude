"use client";
import { useActionState } from "react";
import type { Estado } from "../../../pacientes/actions";
import { reclassificar } from "./actions";

const OPCOES = [["EMERGENCIA", "EMERGÊNCIA", "#D60000"], ["MUITO_URGENTE", "MUITO URGENTE", "#FFA500"], ["URGENTE", "URGENTE", "#c9a800"], ["POUCO_URGENTE", "POUCO URGENTE", "#007705"], ["NORMAL", "NORMAL", "#0044FF"]] as const;
export function FormReclassificar({ id, atual }: { id: string; atual: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(reclassificar, {});
  return (
    <form action={acao} className="space-y-3 p-3 text-[13px]" aria-label="Reclassificar risco">
      <input type="hidden" name="id" value={id} />
      <fieldset className="space-y-1"><legend className="mb-1 text-[12px]">Novo risco *</legend>
        {OPCOES.map(([k, nome, cor]) => <label key={k} className="flex items-center gap-2 font-bold" style={{ color: cor }}><input type="radio" name="risco" value={k} defaultChecked={k === atual} />{nome}</label>)}
      </fieldset>
      {e.erro && <p role="alert" className="text-bad">{e.erro}</p>}
      <div className="flex gap-2"><button disabled={p} className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60">Reclassificar</button><a href="/integrada" className="rounded-lg border border-hairline bg-card bg-white px-4 py-1">Fechar</a></div>
    </form>
  );
}
