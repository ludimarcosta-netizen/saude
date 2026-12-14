"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { participante, registrar } from "./actions";
import { PUBLICO_ALVO } from "@/lib/integracoes/esus/dominios";
import { MARCADOR_TEMA_PRATICA, TEMA_PRATICA } from "@/lib/integracoes/esus/atividade-coletiva";

const campo = "mt-0.5 block w-full rounded-lg border border-hairline bg-card bg-white px-1.5 py-1 text-[13px]";
const botao = "w-fit rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover disabled:opacity-60";
const AGRAVOS: [string, string][] = [["DST_AIDS", "DST/AIDS"], ["DIABETES", "Diabetes"], ["HIPERTENSAO", "Hipertensão"], ["HANSENIASE", "Hanseníase"], ["TUBERCULOSE", "Tuberculose"]];

export function FormAtividade({ profissionais, sugestoes, hoje, padraoProfissional }: { profissionais: { id: string; nome: string }[]; sugestoes: { codigo: string; nome: string }[]; hoje: string; padraoProfissional: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(registrar, {});
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Nova atividade coletiva">
      <label>Data *<input type="date" name="data" defaultValue={hoje} max={hoje} required className={campo} /></label>
      <label className="sm:col-span-2">Procedimento (SIGTAP) *<input name="procedimento" list="proc-coletivos" required inputMode="numeric" maxLength={10} placeholder="0101010010" className={campo} /><datalist id="proc-coletivos">{sugestoes.map((s) => <option key={s.codigo} value={s.codigo}>{s.nome}</option>)}</datalist></label>
      <label>Quantidade *<input type="number" name="quantidade" min={1} max={100000} required className={campo} /></label>
      <label className="sm:col-span-2">Profissional responsável *<select name="profissionalId" defaultValue={padraoProfissional} required className={campo}>{profissionais.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
      <label className="sm:col-span-2">Profissionais de apoio<select name="apoio" multiple size={3} className={campo}>{profissionais.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
      <label>CBO<input name="cbo" inputMode="numeric" maxLength={6} className={campo} /></label>
      <label>Faixa de idade<input name="faixaIdade" maxLength={40} className={campo} /></label>
      <fieldset className="sm:col-span-2"><legend>Agravos trabalhados</legend><div className="flex flex-wrap gap-3">{AGRAVOS.map(([k, v]) => <label key={k} className="flex items-center gap-1"><input type="checkbox" name="agravos" value={k} />{v}</label>)}</div></fieldset>
      <fieldset className="sm:col-span-4"><legend>Público-alvo (ficha do e-SUS)</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{Object.entries(PUBLICO_ALVO).map(([k, v]) => <label key={k} className="flex items-center gap-1"><input type="checkbox" name="publico" value={k} />{v}</label>)}</div></fieldset>
      <label>Turno<select name="turno" defaultValue="" className={campo}><option value="">—</option><option value="1">Manhã</option><option value="2">Tarde</option><option value="3">Noite</option></select></label>
      <fieldset className="sm:col-span-4"><legend>Práticas em saúde (ficha do e-SUS: marque ao menos uma)</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{Object.entries(MARCADOR_TEMA_PRATICA).filter(([, c]) => TEMA_PRATICA[c].tipo === "pratica").map(([m, c]) => <label key={m} className="flex items-center gap-1"><input type="checkbox" name="marcador" value={m} />{TEMA_PRATICA[c].nome}</label>)}</div></fieldset>
      <fieldset className="sm:col-span-4"><legend>Temas para saúde</legend><div className="flex flex-wrap gap-x-4 gap-y-1">{Object.entries(MARCADOR_TEMA_PRATICA).filter(([, c]) => TEMA_PRATICA[c].tipo === "tema").map(([m, c]) => <label key={m} className="flex items-center gap-1"><input type="checkbox" name="marcador" value={m} />{TEMA_PRATICA[c].nome}</label>)}</div></fieldset>
      <label className="sm:col-span-4">Observação<input name="observacao" maxLength={500} className={campo} /></label>
      <fieldset className="grid gap-2 sm:col-span-4 sm:grid-cols-4"><legend className="mb-1">Saúde na Escola (PSE)</legend>
        <label className="flex items-center gap-1"><input type="checkbox" name="pse" />Atividade do PSE</label>
        <label>Setor do PSE<select name="setor" defaultValue="" className={campo}><option value="">—</option><option value="EDUCACAO">Educação</option><option value="SAUDE">Saúde</option></select></label>
        <label>INEP da escola<input name="inep" inputMode="numeric" maxLength={8} className={campo} /></label>
      </fieldset>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-bad">{e.erro}</p>}</div>
      <button disabled={p} className={botao}>Gravar</button>
    </form>
  );
}

export function FormParticipante({ atividadeId }: { atividadeId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(participante.bind(null, atividadeId), {});
  return (
    <form action={acao} className="grid gap-3 p-3 text-[12px] sm:grid-cols-4" aria-label="Incluir participante">
      <label className="sm:col-span-2">Paciente (CNS, CPF ou nome) *<input name="busca" required className={campo} /></label>
      <label>Peso (kg)<input name="pesoKg" inputMode="decimal" className={campo} /></label>
      <label>Altura (cm)<input name="alturaCm" inputMode="decimal" className={campo} /></label>
      <label className="flex items-center gap-1"><input type="checkbox" name="avaliacaoAlterada" />Avaliação alterada</label>
      <label className="flex items-center gap-1"><input type="checkbox" name="cessouFumo" />Cessou o fumo</label>
      <label className="flex items-center gap-1"><input type="checkbox" name="abandonouGrupo" />Abandonou o grupo</label>
      <label>Sessão<input name="sessao" maxLength={20} className={campo} /></label>
      <div className="sm:col-span-4">{e.erro ? <p role="alert" className="text-bad">{e.erro}</p> : e.ok ? <p role="status" className="text-ok">{e.ok}</p> : null}</div>
      <button disabled={p} className={botao}>Incluir</button>
    </form>
  );
}
