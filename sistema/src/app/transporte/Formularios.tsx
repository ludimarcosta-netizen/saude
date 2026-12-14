"use client";
import { useActionState } from "react";
import { useMunicipio } from "@/components/MunicipioContext";
import type { Estado } from "../pacientes/actions";
import { novaViagem, novoVeiculo } from "./actions";

const campo = "mt-1 block w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink";
const rotulo = "text-[13px] text-muted";
const botao = "rounded-full bg-accent px-5 py-2.5 text-[15px] text-white disabled:opacity-60";
const Msg = ({ e }: { e: Estado }) => (e.erro ? <p role="alert" className="text-[14px] text-bad">{e.erro}</p> : e.ok ? <p className="text-[14px] text-ok">{e.ok}</p> : null);

export function FormVeiculo() {
  const [e, acao, p] = useActionState<Estado, FormData>(novoVeiculo, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-4" aria-label="Novo veículo">
      <label className={rotulo}>Placa *<input name="placa" required className={campo} placeholder="ABC1D23" /></label>
      <label className={`${rotulo} sm:col-span-2`}>Modelo *<input name="modelo" required className={campo} /></label>
      <label className={rotulo}>Ano<input name="ano" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>Lugares<input name="lugares" inputMode="numeric" className={campo} /></label>
      <label className="flex items-center gap-2 pt-6 text-[15px]"><input type="checkbox" name="terceirizado" />Terceirizado</label>
      <label className={`${rotulo} sm:col-span-2`}>Observação<input name="observacao" className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Cadastrar veículo</button></div>
    </form>
  );
}

export function FormViagem({ veiculos }: { veiculos: { id: string; rotulo: string }[] }) {
  const [e, acao, p] = useActionState<Estado, FormData>(novaViagem, {});
  const mun = useMunicipio();
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-4" aria-label="Nova viagem">
      <label className={`${rotulo} sm:col-span-2`}>Veículo *<select name="veiculoId" required className={campo}>{veiculos.map((v) => <option key={v.id} value={v.id}>{v.rotulo}</option>)}</select></label>
      <label className={rotulo}>Saída *<input name="dataSaida" type="date" required className={campo} /></label>
      <label className={rotulo}>Hora<input name="horaSaida" type="time" className={campo} /></label>
      <label className={`${rotulo} sm:col-span-2`}>Local de saída *<input name="localSaida" required className={campo} defaultValue={mun.nome} /></label>
      <label className={`${rotulo} sm:col-span-2`}>Destino *<input name="destino" required className={campo} /></label>
      <label className={rotulo}>Retorno<input name="dataRetorno" type="date" className={campo} /></label>
      <label className={rotulo}>Km saída<input name="kmSaida" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>Km retorno<input name="kmRetorno" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>Observação<input name="observacao" className={campo} /></label>
      {[0, 1, 2].map((i) => <label key={i} className={`${rotulo} sm:col-span-2`}>Passageiro {i + 1} (nome, CNS ou CPF)<input name="passageiro" className={campo} /></label>)}
      <label className={`${rotulo} sm:col-span-2`}>Acompanhante (CNS ou CPF)<input name="acompanhante" className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>Registrar viagem</button></div>
    </form>
  );
}
