"use client";
import { useActionState } from "react";
import { useMunicipio } from "@/components/MunicipioContext";
import type { Estado } from "../../pacientes/actions";
import { salvarAih } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const C = ({ n, t, ph, req = true, max }: { n: string; t: string; ph?: string; req?: boolean; max?: number }) => (
  <label className={rot}>{t}<input name={n} required={req} placeholder={ph} maxLength={max} className={campo} /></label>
);

export function FormAih({ pendentes }: { pendentes: { id: string; rotulo: string }[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(salvarAih, {});
  const mun = useMunicipio();
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Dados da AIH">
      <label className={`${rot} sm:col-span-3`}>Internação com alta
        <select name="internacaoId" required className={campo}>{pendentes.map((i) => <option key={i.id} value={i.id}>{i.rotulo}</option>)}</select></label>
      <C n="secundarios" t="Procedimentos secundários (código:qtd, até 8)" ph="0301060061:2, 0214010015" req={false} /><C n="numeroAih" t="Nº da AIH (em branco: próximo da faixa autorizada)" req={false} max={13} /><C n="orgaoEmissor" t="Órgão emissor" max={10} /><C n="municipioHospital" t="Município do hospital (IBGE)" ph="520547" max={6} />
      <C n="especialidade" t="Especialidade do leito" ph="03" max={2} />
      <label className={rot}>Modalidade<select name="modalidade" className={campo}><option value="02">Hospitalar</option><option value="03">Hospital dia</option><option value="04">Internação domiciliar</option></select></label>
      <label className={rot}>Data de emissão<input type="date" name="dataEmissao" required className={campo} /></label>
      <C n="procedimentoRealizado" t="Procedimento realizado (SIGTAP)" max={10} /><C n="motivoSaida" t="Motivo de saída (código)" max={2} />
      <label className={rot}>Raça/cor<select name="racaCor" className={campo}><option value="01">Branca</option><option value="02">Preta</option><option value="03">Parda</option><option value="04">Amarela</option><option value="05">Indígena</option></select></label>
      <C n="docMedicoSolicitante" t="Médico solicitante (CPF ou CNS)" max={15} /><C n="docMedicoResponsavel" t="Médico responsável (CPF ou CNS)" max={15} />
      <C n="docDiretorClinico" t="Diretor clínico (CPF ou CNS)" max={15} /><C n="docAutorizador" t="Autorizador (CPF ou CNS)" max={15} />
      <C n="nomeResponsavel" t="Responsável pelo paciente" max={70} /><C n="prontuario" t="Nº do prontuário (em branco: o do paciente nesta unidade)" req={false} max={15} />
      <C n="tipoLogradouro" t="Tipo de logradouro (código)" ph="081" max={3} /><C n="logradouro" t="Logradouro" max={50} /><C n="numeroEndereco" t="Número" max={7} />
      <C n="complemento" t="Complemento" req={false} max={15} /><C n="bairro" t="Bairro" max={30} /><C n="municipioResidencia" t="Município de residência (IBGE)" max={6} />
      <C n="uf" t="UF" ph={mun.uf} max={2} /><C n="cep" t="CEP" req={false} max={8} /><C n="telefone" t="Telefone (DDD + 9 dígitos)" ph="62991234567" max={11} /><C n="cboProfissional" t="CBO do médico responsável" ph="225125" max={6} />
      <input type="hidden" name="nacionalidade" value="010" />
      <div className="space-y-2 sm:col-span-3">
        {e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}
        <button disabled={p || pendentes.length === 0} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60">Salvar dados da AIH</button>
      </div>
    </form>
  );
}
