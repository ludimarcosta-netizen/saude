"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { agendar, etapa, novaSala } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
const mini = "rounded-full bg-black/[.06] px-3 py-1.5 text-[13px] disabled:opacity-60";
const Msg = ({ e }: { e: Estado }) => <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;

export function FormSala() {
  const [e, a, p] = useActionState<Estado, FormData>(novaSala, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Nova sala">
      <label className={rot}>Código<input name="codigo" required placeholder="CC-01" className={campo} /></label>
      <label className={rot}>Nome<input name="nome" required placeholder="Sala cirúrgica 1" className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className={btn}>Cadastrar sala</button></div>
      <div className="sm:col-span-3"><Msg e={e} /></div>
    </form>
  );
}
export function FormAgendar({ salas }: { salas: { id: string; rotulo: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(agendar, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Agendar cirurgia">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>Sala<select name="salaId" required className={campo}>{salas.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}</select></label>
      <label className={rot}>Início<input type="datetime-local" name="inicio" required className={campo} /></label>
      <label className={rot}>Duração (min)<input name="duracao" type="number" min={15} defaultValue={60} required className={campo} /></label>
      <label className={rot}>Procedimento SIGTAP<input name="procedimento" inputMode="numeric" maxLength={10} required className={campo} /></label>
      <label className={rot}>CID-10<input name="cid10" required placeholder="K35.8" className={campo} /></label>
      <label className={rot}>Anestesia<select name="anestesia" className={campo}>{["GERAL", "RAQUI", "PERIDURAL", "LOCAL", "SEDACAO"].map((x) => <option key={x}>{x}</option>)}</select></label>
      <div className="space-y-2 sm:col-span-4"><Msg e={e} /><button disabled={p || salas.length === 0} className={btn}>Agendar</button></div>
    </form>
  );
}
export function Acao({ id, acao, rotulo, motivo }: { id: string; acao: string; rotulo: string; motivo?: boolean }) {
  const [e, a, p] = useActionState<Estado, FormData>(etapa, {});
  return (
    <form action={a} className="inline-flex items-center gap-2">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="acao" value={acao} />
      {motivo && <input name="motivo" required placeholder="Motivo" className="rounded-xl bg-black/[.06] px-3 py-1.5 text-[13px] outline-none" />}
      <button disabled={p} className={mini}>{rotulo}</button>
      {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}
    </form>
  );
}
