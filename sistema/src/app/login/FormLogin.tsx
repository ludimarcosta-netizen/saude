"use client";
import { useActionState } from "react";
import { entrar, type EstadoForm } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-4 py-3 text-[17px] text-ink outline-none";
export function FormLogin() {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(entrar, {});
  return (
    <form action={acao} className="space-y-3" aria-label="Login">
      <label className="block text-[14px] text-muted">Usuário
        <input name="login" autoComplete="username" required className={campo} /></label>
      <label className="block text-[14px] text-muted">Senha
        <input name="senha" type="password" autoComplete="current-password" required className={campo} /></label>
      {estado.erro && <p role="alert" className="text-[14px] text-bad">{estado.erro}</p>}
      <button disabled={pendente} className="w-full rounded-full bg-accent py-3 text-[17px] text-white disabled:opacity-60">
        {pendente ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
