"use client";
import { useActionState, useState } from "react";
import { selectCls } from "@/components/ui/primitives";
import { rotuloCbo } from "@/lib/domain/cbo-rotulos";
import type { ProfissionalDestinoUI } from "../../../pacientes/Formularios";
import type { Estado } from "../../../pacientes/actions";
import { reclassificar } from "./actions";

const OPCOES = [["EMERGENCIA", "EMERGÊNCIA", "#D60000"], ["MUITO_URGENTE", "MUITO URGENTE", "#FFA500"], ["URGENTE", "URGENTE", "#c9a800"], ["POUCO_URGENTE", "POUCO URGENTE", "#007705"], ["NORMAL", "NORMAL", "#0044FF"]] as const;
export function FormReclassificar({
  id,
  atual,
  destinoAtual,
  profissionaisDestino,
}: {
  id: string;
  atual: string | null;
  destinoAtual: string | null;
  profissionaisDestino: ProfissionalDestinoUI[];
}) {
  const [e, acao, p] = useActionState<Estado, FormData>(reclassificar, {});
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const temAtivos = profissionaisDestino.some((x) => x.emAtendimento);
  const lista = temAtivos && !mostrarTodos
    ? profissionaisDestino.filter((x) => x.emAtendimento || x.id === destinoAtual)
    : profissionaisDestino;
  const medicos = lista.filter((x) => x.grupo === "MEDICO");
  const equipe = lista.filter((x) => x.grupo === "EQUIPE");
  const destinoAusente = Boolean(destinoAtual && !lista.some((x) => x.id === destinoAtual));
  const rotuloProf = (x: ProfissionalDestinoUI) =>
    `${x.nome}${x.localAtendimento ? ` (${x.localAtendimento})` : ""}${x.cbo ? ` — ${rotuloCbo(x.cbo)}` : ""}`;
  return (
    <form action={acao} className="space-y-3 p-3 text-[13px]" aria-label="Reclassificar risco">
      <input type="hidden" name="id" value={id} />
      <fieldset className="space-y-1"><legend className="mb-1 text-[12px]">Novo risco *</legend>
        {OPCOES.map(([k, nome, cor]) => <label key={k} className="flex items-center gap-2 font-bold" style={{ color: cor }}><input type="radio" name="risco" value={k} defaultChecked={k === atual} />{nome}</label>)}
      </fieldset>
      <div className="space-y-1 text-[12px]">
        <label className="block">
          Profissional de destino (manter ou redirecionar)
          <select name="profissionalDestinoId" defaultValue={destinoAtual ?? ""} className={selectCls}>
            <option value="">{destinoAtual ? "Manter encaminhamento atual" : "Não encaminhar (sem profissional específico)"}</option>
            {destinoAusente && destinoAtual && <option value={destinoAtual}>Profissional atual</option>}
            {medicos.length > 0 && (
              <optgroup label="Médicos">
                {medicos.map((x) => <option key={x.id} value={x.id}>{rotuloProf(x)}</option>)}
              </optgroup>
            )}
            {equipe.length > 0 && (
              <optgroup label="Enfermagem e demais profissionais">
                {equipe.map((x) => <option key={x.id} value={x.id}>{rotuloProf(x)}</option>)}
              </optgroup>
            )}
          </select>
        </label>
        {temAtivos && (
          <label className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <input type="checkbox" checked={mostrarTodos} onChange={(ev) => setMostrarTodos(ev.target.checked)} />
            Mostrar todos da unidade ({profissionaisDestino.length})
          </label>
        )}
      </div>
      {e.erro && <p role="alert" className="text-bad">{e.erro}</p>}
      <div className="flex gap-2"><button disabled={p} className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60">Reclassificar</button><a href="/integrada" className="rounded-lg border border-hairline bg-card bg-white px-4 py-1">Fechar</a></div>
    </form>
  );
}
