"use client";
import { useActionState, useState } from "react";
import type { Estado } from "../pacientes/actions";
import { gravarFila, observacao, solicitar } from "./actions";

const campo = "mt-0.5 block w-full border border-[#8aa3bb] bg-white px-1.5 py-1 text-[13px]";
const botao = "w-fit border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-white disabled:opacity-60";
type Fila = { id: string; nome: string; tipo: string; procedimentos: string[] };

export function FormSolicitacao({ filas, nomes, hoje }: { filas: Fila[]; nomes: Record<string, string>; hoje: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(solicitar, {});
  const [fila, setFila] = useState(filas[0]?.id ?? "");
  const procs = filas.find((f) => f.id === fila)?.procedimentos ?? [];
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Nova solicitação">
      <label className="sm:col-span-2">Paciente (nome, CNS ou CPF) *<input name="busca" required minLength={3} className={campo} /></label>
      <label>Fila *<select name="filaId" required value={fila} onChange={(ev) => setFila(ev.target.value)} className={campo}>{filas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
      <label>Procedimento{procs.length ? "" : " (opcional)"}
        {procs.length > 0 ? <select name="procedimento" className={campo}><option value="">—</option>{procs.map((c) => <option key={c} value={c}>{c} {nomes[c] ?? ""}</option>)}</select> : <input name="procedimento" inputMode="numeric" maxLength={10} placeholder="SIGTAP" className={campo} />}</label>
      <label>Data do agendamento<input type="date" name="data" min={hoje} className={campo} /></label>
      <label>Hora<input type="time" name="hora" className={campo} /></label>
      <label className="sm:col-span-4">Observação<textarea name="observacao" maxLength={4000} rows={2} className={campo} /></label>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-ok">{e.ok}</p>}</div>
      <button disabled={p || filas.length === 0} className={botao}>Gravar</button>
    </form>
  );
}

export function FormObservacao({ id }: { id: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(observacao.bind(null, id), {});
  return (
    <form action={acao} className="grid gap-2 p-3 text-[12px]" aria-label="Nova observação">
      <label>Observação no histórico<textarea name="texto" required maxLength={4000} rows={2} className={campo} /></label>
      {e.erro && <p role="alert" className="text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-ok">{e.ok}</p>}
      <button disabled={p} className={botao}>Registrar</button>
    </form>
  );
}

export function FormFila({ fila }: { fila?: { id: string; tipo: string; nome: string; cor: string | null; ativo: boolean; procedimentos: string[] } }) {
  const [e, acao, p] = useActionState<Estado, FormData>(gravarFila.bind(null, fila?.id), {});
  return (
    <form action={acao} className="grid gap-2 p-3 text-[12px] sm:grid-cols-4" aria-label={fila ? `Fila ${fila.nome}` : "Nova fila"}>
      <label className="sm:col-span-2">Nome *<input name="nome" required defaultValue={fila?.nome} maxLength={80} className={campo} /></label>
      <label>Tipo *<select name="tipo" defaultValue={fila?.tipo ?? "PROCEDIMENTO"} className={campo}><option value="CONSULTA">Consulta(s)</option><option value="PROCEDIMENTO">Procedimento(s)</option><option value="VACINA">Vacina(s)</option><option value="GERAL">Geral</option></select></label>
      <label>Cor<input type="color" name="cor" defaultValue={fila?.cor ?? "#3f74a8"} className={campo + " h-8"} /></label>
      <label className="sm:col-span-3">Procedimentos SIGTAP atendidos (códigos separados por vírgula; vazio = qualquer)<input name="procedimentos" defaultValue={fila?.procedimentos.join(", ")} className={campo} /></label>
      <label className="flex items-center gap-1 self-end"><input type="checkbox" name="ativo" defaultChecked={fila?.ativo ?? true} />Ativa</label>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-ok">{e.ok}</p>}</div>
      <button disabled={p} className={botao}>{fila ? "Salvar" : "Cadastrar fila"}</button>
    </form>
  );
}
