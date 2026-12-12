"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { chegada } from "./actions";

export function FormChegada() {
  const [e, acao, p] = useActionState<Estado, FormData>(chegada, {});
  const campo = "mt-0.5 block w-full border border-[#8aa3bb] bg-white px-1.5 py-1 text-[13px]";
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Registrar chegada">
      <label className="sm:col-span-2">Usuário do Serviço (nome, CNS ou CPF) *<input name="busca" required className={campo} /></label>
      <label className="sm:col-span-2">Acompanhante<input name="acompanhante" maxLength={120} className={campo} /></label>
      <div className="sm:col-span-3">{e.erro ? <p role="alert" className="text-bad">{e.erro}</p> : e.ok ? <p role="status" className="text-ok">{e.ok}</p> : null}</div>
      <button disabled={p} className="w-fit border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-white disabled:opacity-60">Registrar chegada</button>
    </form>
  );
}
