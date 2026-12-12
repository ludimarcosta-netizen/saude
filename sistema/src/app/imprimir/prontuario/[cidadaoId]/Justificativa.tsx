"use client";
import { useActionState } from "react";
import { solicitar } from "./actions";

export function Justificativa({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState(solicitar.bind(null, cidadaoId), {});
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px]" aria-label="Justificativa da impressão">
      <label>Justificativa da impressão *<textarea name="justificativa" required minLength={5} maxLength={500} rows={3} className="mt-0.5 block w-full border border-[#8aa3bb] px-1.5 py-1 text-[13px]" /></label>
      {e.erro && <p role="alert" className="text-bad">{e.erro}</p>}
      <button disabled={p} className="w-fit border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-white disabled:opacity-60">Gerar relatório</button>
    </form>
  );
}
