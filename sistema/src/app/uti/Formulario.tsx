"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { escore } from "./actions";

const campo = "rounded-xl bg-black/[.06] px-3 py-1.5 text-[13px] outline-none";
export function FormEscore({ internacaoId }: { internacaoId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(escore, {});
  return (
    <form action={a} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="internacaoId" value={internacaoId} />
      <select name="tipo" className={campo}><option value="SOFA">SOFA (0–24)</option><option value="APACHE2">APACHE II (0–71)</option><option value="GLASGOW">Glasgow (3–15)</option></select>
      <input name="valor" type="number" required className={`${campo} w-20`} aria-label="Valor do escore" />
      <button disabled={p} className="rounded-full bg-black/[.06] px-3 py-1.5 text-[13px] disabled:opacity-60">Registrar</button>
      {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}{e.ok && <span role="status" className="text-[12px] text-ok">{e.ok}</span>}
    </form>
  );
}
