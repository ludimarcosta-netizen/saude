"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { agendarEnc, cancelarEnc, concluirEnc, novoEncaminhamento } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
const mini = "rounded-full bg-black/[.06] px-3 py-1 text-[13px]";
const peq = "rounded-xl bg-black/[.06] px-2 py-1 text-[13px]";
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[12px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[12px] text-ok">{e.ok}</p>}</>;
}

export function FormEncaminhamento() {
  const [e, a, p] = useActionState<Estado, FormData>(novoEncaminhamento, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Novo encaminhamento">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>Especialidade<input name="especialidade" required className={campo} /></label>
      <label className={rot}>Risco<select name="risco" className={campo} defaultValue="VERDE"><option value="VERMELHO">Vermelho (urgência)</option><option value="AMARELO">Amarelo</option><option value="VERDE">Verde</option><option value="AZUL">Azul (eletivo)</option></select></label>
      <label className={rot}>CID-10<input name="cid10" required placeholder="R07.4" className={campo} /></label>
      <label className={rot}>Procedimento SIGTAP (opcional)<input name="procedimento" inputMode="numeric" maxLength={10} className={campo} /></label>
      <label className={`${rot} sm:col-span-4`}>Justificativa clínica<textarea name="justificativa" required minLength={10} rows={3} className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Encaminhar</button></div>
    </form>
  );
}
export function FormAgendar({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(agendarEnc, {});
  return (
    <form action={a} className="flex flex-wrap items-center gap-2"><input type="hidden" name="id" value={id} />
      <input name="destino" required placeholder="Destino" aria-label="Destino" className={`${peq} w-36`} />
      <input name="dataAgendada" type="date" required aria-label="Data agendada" className={peq} />
      <button disabled={p} className={mini}>Agendar</button><Msg e={e} /></form>
  );
}
export function FormConcluir({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(concluirEnc, {});
  return <form action={a} className="flex items-center gap-2"><input type="hidden" name="id" value={id} /><button disabled={p} className={mini}>Marcar realizado</button><Msg e={e} /></form>;
}
export function FormCancelar({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(cancelarEnc, {});
  return (
    <form action={a} className="flex items-center gap-2"><input type="hidden" name="id" value={id} />
      <input name="motivo" required minLength={5} placeholder="Motivo do cancelamento" aria-label="Motivo" className={`${peq} w-44`} />
      <button disabled={p} className={mini}>Cancelar</button><Msg e={e} /></form>
  );
}
