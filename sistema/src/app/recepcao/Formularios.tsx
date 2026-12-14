"use client";
import { useActionState, useState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorPaciente, SeletorSigtap } from "@/components/ui/Seletores";
import { btnPrimary, FormFeedback, inputCls, labelCls, selectCls, textareaCls } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { gravarFila, observacao, solicitar } from "./actions";

type Fila = { id: string; nome: string; tipo: string; procedimentos: string[] };

export function FormSolicitacao({ filas, nomes, hoje }: { filas: Fila[]; nomes: Record<string, string>; hoje: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(solicitar, {});
  const [fila, setFila] = useState(filas[0]?.id ?? "");
  const procs = filas.find((f) => f.id === fila)?.procedimentos ?? [];
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Nova solicitação">
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Paciente (nome, CNS ou CPF) *</span>
        <SeletorPaciente name="busca" modo="busca" required placeholder="Buscar cidadão…" />
      </div>
      <label className={labelCls}>
        Fila *
        <select name="filaId" required value={fila} onChange={(ev) => setFila(ev.target.value)} className={selectCls}>
          {filas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
      </label>
      <div className={labelCls}>
        <span>Procedimento{procs.length ? "" : " (opcional)"}</span>
        {procs.length > 0 ? (
          <select name="procedimento" className={selectCls}>
            <option value="">—</option>
            {procs.map((c) => <option key={c} value={c}>{c} {nomes[c] ?? ""}</option>)}
          </select>
        ) : (
          <SeletorSigtap name="procedimento" placeholder="SIGTAP (opcional)" />
        )}
      </div>
      <label className={labelCls}>Data do agendamento<input type="date" name="data" min={hoje} className={inputCls} /></label>
      <label className={labelCls}>Hora<input type="time" name="hora" className={inputCls} /></label>
      <div className="sm:col-span-2" />
      <label className={`${labelCls} sm:col-span-4`}>Observação<textarea name="observacao" maxLength={4000} rows={2} className={textareaCls} /></label>
      <div className="sm:col-span-4 space-y-2">
        <FormFeedback estado={e} />
        <button disabled={p || filas.length === 0} className={btnPrimary}>{p ? "Gravando…" : "Gravar solicitação"}</button>
      </div>
    </FormSeguro>
  );
}

export function FormObservacao({ id }: { id: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(observacao.bind(null, id), {});
  return (
    <FormSeguro action={acao} resetKey={e.ok} className="grid gap-3" aria-label="Nova observação">
      <label className={labelCls}>Observação no histórico<textarea name="texto" required maxLength={4000} rows={2} className={textareaCls} /></label>
      <FormFeedback estado={e} />
      <div><button disabled={p} className={btnPrimary}>{p ? "Salvando…" : "Registrar"}</button></div>
    </FormSeguro>
  );
}

export function FormFila({ fila }: { fila?: { id: string; tipo: string; nome: string; cor: string | null; ativo: boolean; procedimentos: string[] } }) {
  const [e, acao, p] = useActionState<Estado, FormData>(gravarFila.bind(null, fila?.id), {});
  return (
    <FormSeguro action={acao} resetKey={fila ? undefined : e.ok} resetarAoSalvar={!fila} className="grid gap-3 sm:grid-cols-4" aria-label={fila ? `Fila ${fila.nome}` : "Nova fila"}>
      <label className={`${labelCls} sm:col-span-2`}>Nome *<input name="nome" required defaultValue={fila?.nome} maxLength={80} className={inputCls} /></label>
      <label className={labelCls}>
        Tipo *
        <select name="tipo" defaultValue={fila?.tipo ?? "PROCEDIMENTO"} className={selectCls}>
          <option value="CONSULTA">Consulta(s)</option>
          <option value="PROCEDIMENTO">Procedimento(s)</option>
          <option value="VACINA">Vacina(s)</option>
          <option value="GERAL">Geral</option>
        </select>
      </label>
      <label className={labelCls}>Cor<input type="color" name="cor" defaultValue={fila?.cor ?? "#0284c7"} className={`${inputCls} h-10 p-1`} /></label>
      <label className={`${labelCls} sm:col-span-3`}>Procedimentos SIGTAP atendidos (códigos separados por vírgula; vazio = qualquer)<input name="procedimentos" defaultValue={fila?.procedimentos.join(", ")} className={`${inputCls} font-mono`} /></label>
      <label className="flex items-center gap-2 pt-6 text-[13px]"><input type="checkbox" name="ativo" defaultChecked={fila?.ativo ?? true} />Ativa</label>
      <div className="sm:col-span-4 space-y-2">
        <FormFeedback estado={e} />
        <button disabled={p} className={btnPrimary}>{fila ? "Salvar" : "Cadastrar fila"}</button>
      </div>
    </FormSeguro>
  );
}
