"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { bloqueio, gerar, marcar } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}

export function FormGerar({ dia }: { dia: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(gerar, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-6" aria-label="Gerar horários">
      <input type="hidden" name="dia" value={dia} />
      <label className="text-[13px] text-muted">Início<input name="horaInicio" type="time" defaultValue="08:00" className={campo} /></label>
      <label className="text-[13px] text-muted">Fim<input name="horaFim" type="time" defaultValue="12:00" className={campo} /></label>
      <label className="text-[13px] text-muted">Minutos<input name="duracaoMin" type="number" defaultValue={20} className={campo} /></label>
      <label className="flex items-end gap-2 pb-2 text-[14px]"><input type="checkbox" name="especializada" />Atendimento especializado</label>
      <div className="flex items-end"><button disabled={p} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60">Gerar</button></div>
      <div className="sm:col-span-5"><Msg e={e} /></div>
    </form>
  );
}

export function FormMarcar({ horarioId, encaixe = false }: { horarioId: string; encaixe?: boolean }) {
  const [e, acao, p] = useActionState<Estado, FormData>(marcar, {});
  return (
    <form action={acao} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="horarioId" value={horarioId} />
      {encaixe && <input type="hidden" name="encaixe" value="1" />}
      <input name="busca" aria-label="Paciente (nome, CNS ou CPF)" placeholder="Paciente: nome, CNS ou CPF" className="w-56 rounded-xl bg-black/[.06] px-3 py-1.5 text-[14px] outline-none" />
      <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" name="urgencia" />Urgência</label>
      <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" name="demandaImediata" />Demanda imediata</label>
      <input name="observacao" maxLength={300} aria-label="Observação" placeholder="Observação" className="w-40 rounded-xl bg-black/[.06] px-3 py-1.5 text-[13px] outline-none" />
      <button disabled={p} className="rounded-full bg-accent px-3 py-1.5 text-[13px] text-white disabled:opacity-60">{encaixe ? "Encaixar" : "Agendar"}</button>
      <Msg e={e} />
    </form>
  );
}

/** Bloqueia ou libera horários do dia (feriado, férias, recesso, reunião): de um profissional ou de toda a unidade, no dia inteiro ou numa faixa. */
export function FormBloqueio({ dia, profissionais }: { dia: string; profissionais: [string, string][] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(bloqueio, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-6" aria-label="Bloquear horários">
      <input type="hidden" name="dia" value={dia} />
      <label className="text-[13px] text-muted sm:col-span-2">Profissional<select name="profissionalId" defaultValue="" className={campo}><option value="">Todos da unidade</option>{profissionais.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></label>
      <label className="text-[13px] text-muted">Início (opcional)<input name="horaInicio" type="time" className={campo} /></label>
      <label className="text-[13px] text-muted">Fim (opcional)<input name="horaFim" type="time" className={campo} /></label>
      <label className="text-[13px] text-muted sm:col-span-2">Motivo (para bloquear)<input name="motivo" maxLength={100} placeholder="Feriado, férias, recesso, reunião de equipe" className={campo} /></label>
      <div className="flex items-end gap-2 sm:col-span-6"><button name="acao" value="bloquear" disabled={p} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60">Bloquear horários</button><button name="acao" value="liberar" disabled={p} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px] disabled:opacity-60">Liberar bloqueados</button></div>
      <div className="sm:col-span-6"><Msg e={e} /></div>
    </form>
  );
}
