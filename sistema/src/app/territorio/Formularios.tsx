"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { novaFamilia } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";

export function FormFamilia() {
  const [e, a, p] = useActionState<Estado, FormData>(novaFamilia, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-2" aria-label="Nova família">
      <label className={rot}>Responsável (CPF ou CNS)<input name="responsavel" required inputMode="numeric" className={campo} /></label>
      <label className={rot}>Nº do prontuário familiar<input name="numero" className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Outros membros (CPF ou CNS, separados por vírgula)<input name="membros" className={campo} /></label>
      <label className={rot}>Logradouro<input name="logradouro" className={campo} /></label>
      <label className={rot}>Número<input name="numeroEnd" className={campo} /></label>
      <label className={rot}>Complemento<input name="complemento" className={campo} /></label>
      <label className={rot}>Bairro<input name="bairro" className={campo} /></label>
      <label className={rot}>CEP<input name="cep" inputMode="numeric" className={campo} /></label>
      <label className="flex items-center gap-2 pt-5 text-[15px]"><input type="checkbox" name="bolsaFamilia" />Beneficiária do Bolsa Família</label>
      <div className="sm:col-span-2 space-y-2">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}<button disabled={p} className={btn}>Cadastrar família</button></div>
    </form>
  );
}
