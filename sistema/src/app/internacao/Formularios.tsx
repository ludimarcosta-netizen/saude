"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { admitir, alta, novoLeito, transferencia, trocarResponsavel } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
export type OpLeito = { id: string; rotulo: string };
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}
const Leitos = ({ nome, leitos }: { nome: string; leitos: OpLeito[] }) => (
  <select name={nome} required className={campo}>{leitos.map((l) => <option key={l.id} value={l.id}>{l.rotulo}</option>)}</select>
);

export function FormLeito() {
  const [e, a, p] = useActionState<Estado, FormData>(novoLeito, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Novo leito">
      <label className={rot}>Código<input name="codigo" required placeholder="CLM-01" className={campo} /></label>
      <label className={rot}>Setor<input name="setor" required placeholder="Clínica Médica" className={campo} /></label>
      <label className={rot}>Tipo<select name="tipo" className={campo}><option value="ENFERMARIA">Enfermaria</option><option value="UTI">UTI</option></select></label>
      <div className="flex items-end"><button disabled={p} className={btn}>Cadastrar leito</button></div>
      <div className="sm:col-span-4"><Msg e={e} /></div>
    </form>
  );
}
export function FormAdmissao({ livres }: { livres: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(admitir, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Internar paciente">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>Leito livre<Leitos nome="leitoId" leitos={livres} /></label>
      <label className={rot}>Caráter<select name="carater" className={campo}><option value="URGENCIA">Urgência</option><option value="ELETIVO">Eletivo</option></select></label>
      <label className={rot}>CID-10 principal<input name="cidPrincipal" required placeholder="J18.9" className={campo} /></label>
      <label className={rot}>CID-10 secundário (opcional)<input name="cidSecundario" placeholder="I10" className={campo} /></label>
      <label className={rot}>CID-10 causas associadas (opcional)<input name="cidCausasAssociadas" className={campo} /></label>
      <label className={rot}>Clínica<select name="clinica" defaultValue="03" className={campo}><option value="01">01 · Cirúrgica</option><option value="02">02 · Obstétrica</option><option value="03">03 · Clínica médica</option><option value="04">04 · Crônicos</option><option value="05">05 · Psiquiatria</option><option value="07">07 · Pediátrica</option></select></label>
      <label className={rot}>Causa externa (opcional)<select name="tipoAcidente" defaultValue="" className={campo}><option value="">Não se aplica</option><option value="TRANSITO">Acidente de trânsito</option><option value="TRABALHO_TIPICO">Acidente de trabalho típico</option><option value="TRABALHO_TRAJETO">Acidente de trabalho de trajeto</option></select></label>
      <label className={`${rot} sm:col-span-2`}>Responsável (nome, CNS ou CPF; opcional)<input name="responsavel" className={campo} /></label>
      <label className={rot}>Diagnóstico inicial<input name="diagnosticoInicial" maxLength={200} className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Sinais e sintomas clínicos<textarea name="sintomas" maxLength={1000} rows={2} className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Condições que justificam a internação<textarea name="justificativaInternacao" maxLength={1000} rows={2} className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Principais resultados de provas diagnósticas<textarea name="resultadosProvas" maxLength={1000} rows={2} className={campo} /></label>
      <label className={rot}>Observações<input name="observacao" className={campo} /></label>
      <label className={rot}>Procedimento SIGTAP (opcional)<input name="procedimentoSolicitado" inputMode="numeric" maxLength={10} className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p || livres.length === 0} className={btn}>Internar</button></div>
    </form>
  );
}
export function FormTransferencia({ internados, livres }: { internados: OpLeito[]; livres: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(transferencia, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Transferir de leito">
      <label className={rot}>Internação<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={rot}>Leito de destino<Leitos nome="leitoDestinoId" leitos={livres} /></label>
      <div className="flex items-end"><button disabled={p || !internados.length || !livres.length} className={btn}>Transferir</button></div>
      <div className="sm:col-span-3"><Msg e={e} /></div>
    </form>
  );
}
const SAIDAS: [string, string][] = [["11", "Alta curado"], ["12", "Alta melhorado"], ["14", "Alta a pedido"], ["15", "Alta com previsão de retorno"], ["16", "Alta por evasão"], ["18", "Alta por outros motivos"], ["19", "Alta de paciente agudo em psiquiatria"],
  ["31", "Transferência para outro estabelecimento"], ["32", "Transferência para internação domiciliar"], ["41", "Óbito com DO do médico assistente"], ["42", "Óbito com DO do IML"], ["43", "Óbito com DO do SVO"], ["51", "Encerramento administrativo"],
  ["61", "Alta da mãe/puérpera e do recém-nascido"], ["62", "Alta da mãe/puérpera e permanência do recém-nascido"], ["63", "Alta da mãe/puérpera e óbito do recém-nascido"], ["64", "Alta da mãe/puérpera com óbito fetal"], ["65", "Óbito da gestante e do concepto"],
  ["66", "Óbito da mãe/puérpera e alta do recém-nascido"], ["67", "Óbito da mãe/puérpera e permanência do recém-nascido"]];
export function FormAlta({ internados }: { internados: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(alta, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Dar alta">
      <label className={rot}>Internação<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={rot}>Tipo de saída<select name="motivo" className={campo} defaultValue="12">{SAIDAS.map(([v, t]) => <option key={v} value={v}>{v} · {t}</option>)}</select></label>
      <label className={rot}>Tipo de óbito (se óbito)<select name="tipoObito" defaultValue="" className={campo}><option value="">—</option><option value="1">Menos de 48 horas</option><option value="2">Mais de 48 horas</option></select></label>
      <label className={rot}>CID da causa da morte (se óbito)<input name="cidCausaMorte" className={campo} /></label>
      <label className={rot}>CID-10 principal na alta<input name="cidPrincipal" className={campo} /></label>
      <label className={rot}>CID-10 secundário<input name="cidSecundario" className={campo} /></label>
      <label className={rot}>CID-10 causas associadas<input name="cidCausasAssociadas" className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Observações<input name="observacao" className={campo} /></label>
      <div className="flex items-end"><button disabled={p || !internados.length} className={btn}>Dar alta</button></div>
      <div className="sm:col-span-3"><Msg e={e} /></div>
    </form>
  );
}

export function FormResponsavel({ internados, medicos }: { internados: OpLeito[]; medicos: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(trocarResponsavel, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Transferir profissional responsável">
      <label className={rot}>Internação<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={rot}>Novo responsável<select name="medicoId" className={campo}>{medicos.map((m) => <option key={m.id} value={m.id}>{m.rotulo}</option>)}</select></label>
      <div className="flex items-end"><button disabled={p || !internados.length} className={btn}>Transferir responsável</button></div>
      <div className="sm:col-span-3"><Msg e={e} /></div>
    </form>
  );
}
