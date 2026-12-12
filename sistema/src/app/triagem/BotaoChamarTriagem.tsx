"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { chamarTriagem } from "./actions";

/** Chama o paciente para a triagem; o local vem preenchido com o da última chamada de triagem do profissional. */
export function BotaoChamarTriagem({ id, localPadrao }: { id: string; localPadrao: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(chamarTriagem, {});
  return (
    <form action={acao} className="flex items-center justify-center gap-1">
      <input type="hidden" name="id" value={id} />
      <input name="local" defaultValue={localPadrao} placeholder="Sala" aria-label="Local da triagem" className="w-20 border border-[#8aa3bb] px-1 py-0.5 text-[12px]" />
      <button disabled={p} className="border border-[#9fb6cc] bg-gradient-to-b from-white to-[#dde8f3] px-2 py-0.5 text-[12px] disabled:opacity-60">🎤 Chamar</button>
      {e.erro && <span role="alert" className="text-[11px] text-bad">{e.erro}</span>}
      {e.ok && <span role="status" className="text-[11px] text-ok">{e.ok}</span>}
    </form>
  );
}
