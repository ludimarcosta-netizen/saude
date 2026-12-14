"use client";
import { useActionState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorPaciente } from "@/components/ui/Seletores";
import { btnPrimary, FormFeedback, inputCls, labelCls } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { chegada } from "./actions";

export function FormChegada() {
  const [e, acao, p] = useActionState<Estado, FormData>(chegada, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Registrar chegada">
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Usuário do Serviço (nome, CNS ou CPF) *</span>
        <SeletorPaciente name="busca" modo="busca" required placeholder="Buscar cidadão…" />
      </div>
      <label className={`${labelCls} sm:col-span-2`}>
        Acompanhante
        <input name="acompanhante" maxLength={120} className={inputCls} />
      </label>
      <div className="sm:col-span-4 space-y-2">
        <FormFeedback estado={e} />
        <button disabled={p} className={btnPrimary}>
          {p ? "Registrando…" : "Registrar chegada"}
        </button>
      </div>
    </FormSeguro>
  );
}
