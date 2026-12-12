"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { novoConvenio } from "./actions";

const campo = "mt-1 block w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink";
export function FormConvenio() {
  const [e, acao, p] = useActionState<Estado, FormData>(novoConvenio, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-4" aria-label="Novo convênio">
      <label className="text-[13px] text-muted sm:col-span-2">Nome *<input name="nome" required className={campo} /></label>
      <label className="text-[13px] text-muted">Código ANS<input name="codigoAns" inputMode="numeric" className={campo} /></label>
      <div className="flex items-end gap-4 pb-2 text-[15px]"><label className="flex items-center gap-2"><input type="checkbox" name="restrito" />Restrito</label><label className="flex items-center gap-2"><input type="checkbox" name="usoHospitalar" />Uso hospitalar</label></div>
      <div className="space-y-2 sm:col-span-4">{e.erro ? <p role="alert" className="text-[14px] text-bad">{e.erro}</p> : e.ok ? <p className="text-[14px] text-ok">{e.ok}</p> : null}<button disabled={p} className="rounded-full bg-accent px-5 py-2.5 text-[15px] text-white disabled:opacity-60">Cadastrar convênio</button></div>
    </form>
  );
}
