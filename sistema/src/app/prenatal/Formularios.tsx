"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { registrar } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";

export function FormGestacao() {
  const [e, a, p] = useActionState<Estado, FormData>(registrar, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Registrar gestação">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>DUM (última menstruação)<input name="dum" type="date" required className={campo} /></label>
      <label className={rot}>Risco gestacional<select name="risco" defaultValue="HABITUAL" className={campo}><option value="HABITUAL">Habitual</option><option value="INTERMEDIARIO">Intermediário</option><option value="ALTO">Alto</option></select></label>
      <label className={rot}>Gestações anteriores<input name="gestacoesPrevias" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Partos vaginais<input name="partosVaginais" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Cesáreas<input name="cesareas" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Abortos<input name="abortos" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={`${rot} sm:col-span-3`}>Observação<input name="observacao" className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60">Registrar gestação</button></div>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</div>
    </form>
  );
}
