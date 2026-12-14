"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { agir, incluir } from "./actions";

const campo = "mt-0.5 block w-full rounded-lg border border-hairline bg-card bg-white px-1.5 py-1 text-[13px]";
const botao = "w-fit rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60";
const Msg = ({ e }: { e: Estado }) => (e.erro ? <p role="alert" className="text-bad">{e.erro}</p> : e.ok ? <p role="status" className="text-ok">{e.ok}</p> : null);

export function FormEspera() {
  const [e, acao, p] = useActionState<Estado, FormData>(incluir, {});
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Incluir na lista de espera">
      <label className="sm:col-span-2">Usuário do Serviço (nome, CNS ou CPF) *<input name="busca" required className={campo} /></label>
      <label>Tipo<select name="tipo" className={campo}><option value="ENC">Encaminhamento</option><option value="EXA">Exame</option><option value="APA">Procedimento (alta complexidade)</option></select></label>
      <label>Gravidade (1 a 5)<input name="gravidade" type="number" min={1} max={5} defaultValue={1} className={campo} /></label>
      <label>CBO (especialidade)<input name="cbo" inputMode="numeric" maxLength={6} placeholder="6 dígitos" className={campo} /></label>
      <label>Especialidade (nome)<input name="cboNome" className={campo} /></label>
      <label>Profissional destino<input name="profissionalDestino" className={campo} /></label>
      <label>Procedimento / exame<input name="procedimento" className={campo} /></label>
      <label>Diagnóstico inicial (CID10)<input name="cid10" maxLength={4} className={campo} /></label>
      <label>Data do provável agendamento<input name="dataProvavel" type="date" className={campo} /></label>
      <label className="sm:col-span-2">Motivo de referência<input name="motivoReferencia" className={campo} /></label>
      <label className="sm:col-span-2">Justificativa<input name="justificativa" className={campo} /></label>
      <label className="sm:col-span-2">Principais sintomas clínicos<input name="sintomas" className={campo} /></label>
      <label className="sm:col-span-2">Principais resultados de provas diagnósticas<input name="resultadosProvas" className={campo} /></label>
      <label className="sm:col-span-4">Observação<input name="observacao" className={campo} /></label>
      <div className="sm:col-span-4"><Msg e={e} /></div>
      <button disabled={p} className={botao}>Gravar</button>
    </form>
  );
}

export function AcaoEspera({ id, situacao }: { id: string; situacao: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(agir, {});
  if (situacao !== "ESP" && situacao !== "AGD") return null;
  return (
    <form action={acao} className="flex flex-wrap items-center gap-1">
      <input type="hidden" name="id" value={id} />
      {situacao === "ESP" && <button disabled={p} name="acao" value="agendar" className="text-accent">Agendado</button>}
      <input name="motivo" placeholder="Motivo" className="w-24 rounded-lg border border-hairline bg-card px-1 py-0.5 text-[12px]" aria-label="Motivo" />
      <input name="justificativa" placeholder="Justificativa" className="w-32 rounded-lg border border-hairline bg-card px-1 py-0.5 text-[12px]" aria-label="Justificativa" />
      <button disabled={p} name="acao" value="finalizar" className="text-accent">Finalizar</button>
      <button disabled={p} name="acao" value="excluir" className="text-bad">Excluir</button>
      <Msg e={e} />
    </form>
  );
}
