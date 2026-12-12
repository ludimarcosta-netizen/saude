"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { admitir, alta, novoLeito, transferencia } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
export type OpLeito = { id: string; rotulo: string };
const MOTIVOS = [["MELHORADO", "Melhorado"], ["CURADO", "Curado"], ["TRANSFERENCIA", "Transferência"], ["EVASAO", "Evasão"], ["OBITO", "Óbito"], ["OUTROS", "Outros"]];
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
export function FormAlta({ internados }: { internados: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(alta, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Dar alta">
      <label className={rot}>Internação<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={rot}>Motivo<select name="motivo" className={campo}>{MOTIVOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <div className="flex items-end"><button disabled={p || !internados.length} className={btn}>Dar alta</button></div>
      <div className="sm:col-span-3"><Msg e={e} /></div>
    </form>
  );
}
