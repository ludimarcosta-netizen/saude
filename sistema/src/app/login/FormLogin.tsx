"use client";
import { useActionState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { btnPrimary, FormFeedback, inputCls, labelCls } from "@/components/ui/primitives";
import { entrar, type EstadoForm } from "./actions";

export function FormLogin() {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(entrar, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="space-y-4" aria-label="Login">
      <label className={labelCls}>
        Usuário
        <input name="login" autoComplete="username" required placeholder="seu.usuario" className={inputCls} />
      </label>
      <label className={labelCls}>
        Senha
        <input name="senha" type="password" autoComplete="current-password" required className={inputCls} />
      </label>
      <FormFeedback estado={estado} />
      <button disabled={pendente} className={`${btnPrimary} w-full py-2.5`}>
        {pendente ? "Entrando…" : "Entrar"}
      </button>
    </FormSeguro>
  );
}
