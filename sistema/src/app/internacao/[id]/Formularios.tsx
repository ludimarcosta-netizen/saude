"use client";
import { useActionState } from "react";
import type { Estado } from "../../pacientes/actions";
import { darDose, novaEvolucao, novaPrescricao, suspenderItem } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[12px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[12px] text-ok">{e.ok}</p>}</>;
}
export function FormEvolucao({ internacaoId }: { internacaoId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(novaEvolucao, {});
  return (
    <form action={a} className="space-y-3" aria-label="Registrar evolução"><input type="hidden" name="internacaoId" value={internacaoId} />
      <label className={rot}>Evolução<textarea name="texto" required minLength={10} rows={3} className={campo} /></label>
      <Msg e={e} /><button disabled={p} className={btn}>Registrar evolução</button></form>
  );
}
export function FormPrescricao({ internacaoId }: { internacaoId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(novaPrescricao, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Prescrever"><input type="hidden" name="internacaoId" value={internacaoId} />
      <label className={rot}>Tipo<select name="tipo" defaultValue="MEDICAMENTO" className={campo}><option value="MEDICAMENTO">Medicamento</option><option value="CUIDADO">Cuidado / observação</option><option value="ALTA">Prescrição de alta</option></select></label>
      <label className={`${rot} sm:col-span-2`}>Medicamento / cuidado<input name="descricao" required className={campo} /></label>
      <label className={rot}>Dose (não vale para cuidado)<input name="dose" className={campo} /></label>
      <label className={rot}>Via (não vale para cuidado)<input name="via" placeholder="VO, IV…" className={campo} /></label>
      <label className={rot}>Frequência<input name="frequencia" required placeholder="8/8h" className={campo} /></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Prescrever</button></div></form>
  );
}
export function FormSuspender({ internacaoId, itemId }: { internacaoId: string; itemId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(suspenderItem, {});
  return (
    <form action={a} className="flex items-center gap-2"><input type="hidden" name="internacaoId" value={internacaoId} /><input type="hidden" name="itemId" value={itemId} />
      <input name="motivo" required minLength={5} placeholder="Motivo" aria-label="Motivo da suspensão" className="w-36 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" />
      <button disabled={p} className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Suspender</button><Msg e={e} /></form>
  );
}
export function FormDose({ internacaoId, itemId }: { internacaoId: string; itemId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(darDose, {});
  return (
    <form action={a} className="flex items-center gap-2"><input type="hidden" name="internacaoId" value={internacaoId} /><input type="hidden" name="itemId" value={itemId} />
      <input name="observacao" maxLength={300} placeholder="Observação" aria-label="Observação da dose" className="w-32 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" />
      <button disabled={p} className="rounded-full bg-accent px-3 py-1 text-[13px] text-white">Administrar dose</button><Msg e={e} /></form>
  );
}
