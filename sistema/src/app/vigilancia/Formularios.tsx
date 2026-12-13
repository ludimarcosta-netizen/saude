"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { classificarAgravo, notificarAgravo, investigarAgravo } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}

export function FormNotificacao({ hoje }: { hoje: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(notificarAgravo, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Notificar agravo">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>CID-10 do agravo<input name="cid10" required placeholder="A90" className={campo} /></label>
      <label className={rot}>Prazo<select name="prazo" className={campo}><option value="SEMANAL">Semanal</option><option value="IMEDIATA">Imediata (24 h)</option></select></label>
      <label className={rot}>Início dos sintomas<input name="dataSintomas" type="date" max={hoje} defaultValue={hoje} required className={campo} /></label>
      <label className={`${rot} sm:col-span-3`}>Observação<input name="observacao" maxLength={2000} className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Notificar</button></div>
    </form>
  );
}
export function FormInvestigacao({ id, hoje, atual }: { id: string; hoje: string; atual?: { data: string | null; resultado: string | null } }) {
  const [e, a, p] = useActionState<Estado, FormData>(investigarAgravo, {});
  return (
    <details className="w-full"><summary className="cursor-pointer text-[12px] text-accent">{atual?.data ? "Corrigir investigação" : "Registrar investigação"}</summary>
      <form action={a} className="mt-2 flex flex-wrap items-end gap-2" aria-label="Investigação do caso">
        <input type="hidden" name="id" value={id} />
        <label className="text-[12px] text-muted">Data<input name="dataInvestigacao" type="date" required max={hoje} defaultValue={atual?.data ?? hoje} className="mt-0.5 block rounded-xl bg-black/[.06] px-2 py-1 text-[13px] text-ink" /></label>
        <label className="min-w-48 flex-1 text-[12px] text-muted">Resultado<input name="resultado" maxLength={1000} defaultValue={atual?.resultado ?? ""} className="mt-0.5 block w-full rounded-xl bg-black/[.06] px-2 py-1 text-[13px] text-ink" /></label>
        <button disabled={p} className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Salvar</button>
        {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}{e.ok && <span role="status" className="text-[12px] text-ok">{e.ok}</span>}
      </form></details>
  );
}
export function FormClassificar({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(classificarAgravo, {});
  return (
    <form action={a} className="flex items-center gap-2" aria-label="Classificar notificação">
      <input type="hidden" name="id" value={id} />
      <select name="classificacao" defaultValue="CONFIRMADO" className="rounded-xl bg-black/[.06] px-2 py-1 text-[13px]"><option value="CONFIRMADO">Confirmar</option><option value="DESCARTADO">Descartar</option></select>
      <button disabled={p} className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Encerrar</button>
      {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}
    </form>
  );
}
