"use client";
import { useActionState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorPaciente } from "@/components/ui/Seletores";
import { btnPrimary, btnSecondary, btnSmPrimary, FormFeedback, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { bloqueio, gerar, marcar } from "./actions";

export function FormGerar({ dia }: { dia: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(gerar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-6" aria-label="Gerar horários">
      <input type="hidden" name="dia" value={dia} />
      <label className={labelCls}>Início<input name="horaInicio" type="time" defaultValue="08:00" className={inputCls} /></label>
      <label className={labelCls}>Fim<input name="horaFim" type="time" defaultValue="12:00" className={inputCls} /></label>
      <label className={labelCls}>Minutos<input name="duracaoMin" type="number" defaultValue={20} className={inputCls} /></label>
      <label className="flex items-end gap-2 pb-2 text-[13px]"><input type="checkbox" name="especializada" />Atendimento especializado</label>
      <div className="flex items-end sm:col-span-2">
        <button disabled={p} className={btnPrimary}>{p ? "Gerando…" : "Gerar horários"}</button>
      </div>
      <div className="sm:col-span-6"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}

export function FormMarcar({ horarioId, encaixe = false }: { horarioId: string; encaixe?: boolean }) {
  const [e, acao, p] = useActionState<Estado, FormData>(marcar, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="horarioId" value={horarioId} />
      {encaixe && <input type="hidden" name="encaixe" value="1" />}
      <div className="w-60">
        <SeletorPaciente name="busca" modo="busca" required placeholder="Paciente: nome, CNS ou CPF" />
      </div>
      <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" name="urgencia" />Urgência</label>
      <label className="flex items-center gap-1 text-[12px]"><input type="checkbox" name="demandaImediata" />Demanda imediata</label>
      <input name="observacao" maxLength={300} aria-label="Observação" placeholder="Observação" className={`${inputCls} !mt-0 !w-44 !py-1.5 !text-[13px]`} />
      <button disabled={p} className={btnSmPrimary}>{encaixe ? "Encaixar" : "Agendar"}</button>
      <div className="w-full"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}

export function FormBloqueio({ dia, profissionais }: { dia: string; profissionais: [string, string][] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(bloqueio, {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-6" aria-label="Bloquear horários">
      <input type="hidden" name="dia" value={dia} />
      <label className={`${labelCls} sm:col-span-2`}>
        Profissional
        <select name="profissionalId" defaultValue="" className={selectCls}>
          <option value="">Todos da unidade</option>
          {profissionais.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
      </label>
      <label className={labelCls}>Início (opcional)<input name="horaInicio" type="time" className={inputCls} /></label>
      <label className={labelCls}>Fim (opcional)<input name="horaFim" type="time" className={inputCls} /></label>
      <label className={`${labelCls} sm:col-span-2`}>Motivo (para bloquear)<input name="motivo" maxLength={100} placeholder="Feriado, férias, recesso…" className={inputCls} /></label>
      <div className="flex items-end gap-2 sm:col-span-6">
        <button name="acao" value="bloquear" disabled={p} className={btnPrimary}>Bloquear horários</button>
        <button name="acao" value="liberar" disabled={p} className={btnSecondary}>Liberar bloqueados</button>
      </div>
      <div className="sm:col-span-6"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}
