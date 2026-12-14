"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { ANTECEDENTES_ROT, FATORES_ROT } from "./rotulos";
import { consulta, registrar } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";

export function FormGestacao() {
  const [e, a, p] = useActionState<Estado, FormData>(registrar, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Registrar gestação">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>DUM (última menstruação)<input name="dum" type="date" required className={campo} /></label>
      <label className={rot}>Risco gestacional<select name="risco" defaultValue="HABITUAL" className={campo}><option value="HABITUAL">Habitual</option><option value="INTERMEDIARIO">Intermediário</option><option value="ALTO">Alto</option></select></label>
      <label className={rot}>Gestações anteriores<input name="gestacoesPrevias" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Partos vaginais<input name="partosVaginais" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Cesáreas<input name="cesareas" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Abortos<input name="abortos" inputMode="numeric" defaultValue="0" className={campo} /></label>
      <label className={rot}>Gravidez planejada<select name="gravidezPlanejada" defaultValue="" className={campo}><option value="">Não informado</option><option value="S">Sim</option><option value="N">Não</option></select></label>
      <label className={rot}>Tipo de gravidez<select name="tipoGravidez" defaultValue="" className={campo}><option value="">Não informado</option><option value="UNICA">Única</option><option value="GEMELAR">Gemelar</option><option value="TRIPLA_OU_MAIS">Tripla ou mais</option><option value="IGNORADO">Ignorado</option></select></label>
      <details className="sm:col-span-4 rounded-xl bg-black/[.04] p-3 text-[14px]"><summary className="cursor-pointer text-muted">Histórico obstétrico completo</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          {([["nascidosVivos", "Nascidos vivos"], ["nascidosMortos", "Nascidos mortos"], ["vivem", "Vivem"], ["rnMaior4500", "RN > 4.500 g"], ["mortosPrimeiraSemana", "Mortos na 1ª semana"], ["mortosAposPrimeiraSemana", "Mortos após a 1ª semana"], ["partosDomiciliares", "Partos domiciliares"]] as const).map(([n, t]) => <label key={n} className={rot}>{t}<input name={n} inputMode="numeric" defaultValue="0" className={campo} /></label>)}
          <label className={rot}>Desfecho da última gestação há menos de 1 ano?<select name="desfechoMenosUmAno" defaultValue="" className={campo}><option value="">Não informado</option><option value="S">Sim</option><option value="N">Não</option></select></label>
        </div>
      </details>
      <fieldset className="sm:col-span-4"><legend className={rot}>Antecedentes clínicos</legend><div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">{ANTECEDENTES_ROT.map(([v, t]) => <label key={v}><input type="checkbox" name="antecedentes" value={v} /> {t}</label>)}</div></fieldset>
      <fieldset className="sm:col-span-4"><legend className={rot}>Fatores de risco da gestação</legend><div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px]">{FATORES_ROT.map(([v, t]) => <label key={v}><input type="checkbox" name="fatoresRisco" value={v} /> {t}</label>)}</div></fieldset>
      <label className={`${rot} sm:col-span-3`}>Observação<input name="observacao" className={campo} /></label>
      <div className="flex items-end"><button disabled={p} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60">Registrar gestação</button></div>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</div>
    </form>
  );
}

/** Consulta de pré-natal: edema, altura uterina, BCF, movimento fetal e vacinação em dia (SIGSS tb_prna_agco). */
export function FormConsultaPreNatal({ hoje }: { hoje: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(consulta, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Consulta de pré-natal">
      <label className={`${rot} sm:col-span-2`}>Gestante (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>Data da consulta<input name="data" type="date" max={hoje} defaultValue={hoje} className={campo} /></label>
      <label className={rot}>Edema<select name="edema" defaultValue="" className={campo}><option value="">—</option><option value="0">- (ausente)</option><option value="1">+</option><option value="2">++</option><option value="3">+++</option></select></label>
      <label className={rot}>Altura uterina (cm)<input name="alturaUterinaCm" inputMode="decimal" placeholder="28,5" className={campo} /></label>
      <label className={rot}>BCF (bpm)<input name="bcf" inputMode="numeric" placeholder="140" className={campo} /></label>
      <label className={rot}>Movimentação fetal<select name="movimentoFetal" defaultValue="" className={campo}><option value="">—</option><option value="S">Sim</option><option value="N">Não</option></select></label>
      <label className={rot}>Vacinação em dia<select name="vacinaEmDia" defaultValue="" className={campo}><option value="">—</option><option value="S">Sim</option><option value="N">Não</option></select></label>
      <label className={rot}>Risco gestacional<select name="risco" defaultValue="" className={campo}><option value="">Manter o atual</option><option value="HABITUAL">Risco habitual</option><option value="INTERMEDIARIO">Risco intermediário</option><option value="ALTO">Alto risco</option></select></label>
      <div className="flex items-end sm:col-span-4"><button disabled={p} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60">Registrar consulta</button></div>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</div>
    </form>
  );
}
