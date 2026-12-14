"use client";
import { useActionState } from "react";
import type { Estado } from "../../actions";
import { registrar } from "./actions";

const campo = "mt-0.5 block w-full rounded-lg border border-hairline bg-card bg-white px-1.5 py-1 text-[13px]";
export function FormInteracao({ cidadaoId, listaEsperaId }: { cidadaoId: string; listaEsperaId?: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrar, {});
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-3" aria-label="Nova interação">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />{listaEsperaId && <input type="hidden" name="listaEsperaId" value={listaEsperaId} />}
      <label>Tipo *<select name="tipo" defaultValue={listaEsperaId ? "LISTA_ESPERA" : "CONSULTA"} className={campo}><option value="CONSULTA">Consulta</option><option value="EXAME">Exame</option><option value="LISTA_ESPERA">Lista de espera</option></select></label>
      <label className="sm:col-span-3">Observação *<textarea name="observacao" required rows={3} maxLength={1000} className={campo} /></label>
      <div className="sm:col-span-3">{e.erro ? <p role="alert" className="text-bad">{e.erro}</p> : e.ok ? <p role="status" className="text-ok">{e.ok}</p> : null}</div>
      <button disabled={p} className="w-fit rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60">Gravar</button>
    </form>
  );
}
