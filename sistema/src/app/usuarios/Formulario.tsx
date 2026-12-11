"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { salvarProfissional } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";

export function FormProfissional({ id, cns, cbo }: { id: string; cns: string | null; cbo: string | null }) {
  const [e, acao, p] = useActionState<Estado, FormData>(salvarProfissional, {});
  return (
    <form action={acao} className="flex flex-wrap items-end gap-2" aria-label="CNS e CBO do profissional">
      <input type="hidden" name="usuarioId" value={id} />
      <label className="text-[13px] text-muted">CNS<input name="cns" inputMode="numeric" defaultValue={cns ?? ""} className={`${campo} w-44`} /></label>
      <label className="text-[13px] text-muted">CBO<input name="cbo" inputMode="numeric" defaultValue={cbo ?? ""} className={`${campo} w-28`} /></label>
      <button disabled={p} className="rounded-full bg-accent px-4 py-2 text-[14px] text-white disabled:opacity-60">Salvar</button>
      {e.erro && <span role="alert" className="text-[13px] text-bad">{e.erro}</span>}
      {e.ok && <span role="status" className="text-[13px] text-ok">{e.ok}</span>}
    </form>
  );
}
