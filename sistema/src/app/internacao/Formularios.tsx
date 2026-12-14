"use client";
import { useActionState, useState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { SeletorPaciente, SeletorSigtap } from "@/components/ui/Seletores";
import { btnPrimary, FormFeedback, inputCls, labelCls, selectCls, textareaCls } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { admitir, alta, novoLeito, transferencia, trocarResponsavel } from "./actions";

export type OpLeito = { id: string; rotulo: string };

const Leitos = ({
  nome,
  leitos,
  valor,
  onMudar,
}: {
  nome: string;
  leitos: OpLeito[];
  valor?: string;
  onMudar?: (v: string) => void;
}) => (
  <select
    name={nome}
    required
    {...(valor !== undefined ? { value: valor, onChange: (ev) => onMudar?.(ev.target.value) } : {})}
    className={selectCls}
  >
    {leitos.map((l) => (
      <option key={l.id} value={l.id}>
        {l.rotulo}
      </option>
    ))}
  </select>
);

export function FormLeito() {
  const [e, a, p] = useActionState<Estado, FormData>(novoLeito, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Novo leito">
      <label className={labelCls}>Código *<input name="codigo" required placeholder="CLM-01" className={inputCls} /></label>
      <label className={labelCls}>Setor *<input name="setor" required placeholder="Clínica Médica" className={inputCls} /></label>
      <label className={labelCls}>
        Tipo
        <select name="tipo" className={selectCls}>
          <option value="ENFERMARIA">Enfermaria</option>
          <option value="UTI">UTI</option>
        </select>
      </label>
      <div className="flex items-end"><button disabled={p} className={btnPrimary}>Cadastrar leito</button></div>
      <div className="sm:col-span-4"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}

export function FormAdmissao({
  livres,
  leitoInicial,
  leitoValor,
  aoMudarLeito,
}: {
  livres: OpLeito[];
  leitoInicial?: string;
  leitoValor?: string;
  aoMudarLeito?: (v: string) => void;
}) {
  const [e, a, p] = useActionState<Estado, FormData>(admitir, {});
  const [leitoSel, setLeitoSel] = useState(leitoInicial || livres[0]?.id || "");
  const valor = leitoValor !== undefined ? leitoValor : leitoSel;
  const mudar = (v: string) => {
    setLeitoSel(v);
    aoMudarLeito?.(v);
  };

  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Internar paciente">
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Paciente (nome, CNS ou CPF) *</span>
        <SeletorPaciente name="busca" modo="busca" required placeholder="Buscar cidadão…" />
      </div>
      <label className={labelCls}>
        Leito livre *
        <Leitos nome="leitoId" leitos={livres} valor={valor} onMudar={mudar} />
      </label>
      <label className={labelCls}>
        Caráter
        <select name="carater" className={selectCls}>
          <option value="URGENCIA">Urgência</option>
          <option value="ELETIVO">Eletivo</option>
        </select>
      </label>
      <label className={labelCls}>CID-10 principal *<input name="cidPrincipal" required placeholder="J18.9" className={inputCls} /></label>
      <label className={labelCls}>CID-10 secundário (opcional)<input name="cidSecundario" placeholder="I10" className={inputCls} /></label>
      <label className={labelCls}>CID-10 causas associadas (opcional)<input name="cidCausasAssociadas" className={inputCls} /></label>
      <label className={labelCls}>
        Clínica
        <select name="clinica" defaultValue="03" className={selectCls}>
          <option value="01">01 · Cirúrgica</option>
          <option value="02">02 · Obstétrica</option>
          <option value="03">03 · Clínica médica</option>
          <option value="04">04 · Crônicos</option>
          <option value="05">05 · Psiquiatria</option>
          <option value="07">07 · Pediátrica</option>
        </select>
      </label>
      <label className={labelCls}>
        Causa externa (opcional)
        <select name="tipoAcidente" defaultValue="" className={selectCls}>
          <option value="">Não se aplica</option>
          <option value="TRANSITO">Acidente de trânsito</option>
          <option value="TRABALHO_TIPICO">Acidente de trabalho típico</option>
          <option value="TRABALHO_TRAJETO">Acidente de trabalho de trajeto</option>
        </select>
      </label>
      <label className={`${labelCls} sm:col-span-2`}>Responsável (nome, CNS ou CPF; opcional)<input name="responsavel" className={inputCls} /></label>
      <label className={labelCls}>Diagnóstico inicial<input name="diagnosticoInicial" maxLength={200} className={inputCls} /></label>
      <label className={`${labelCls} sm:col-span-2`}>Sinais e sintomas clínicos<textarea name="sintomas" maxLength={1000} rows={2} className={textareaCls} /></label>
      <label className={`${labelCls} sm:col-span-2`}>Condições que justificam a internação<textarea name="justificativaInternacao" maxLength={1000} rows={2} className={textareaCls} /></label>
      <label className={`${labelCls} sm:col-span-2`}>Principais resultados de provas diagnósticas<textarea name="resultadosProvas" maxLength={1000} rows={2} className={textareaCls} /></label>
      <label className={labelCls}>Observações<input name="observacao" className={inputCls} /></label>
      <div className={labelCls}>
        <span>Procedimento SIGTAP (opcional)</span>
        <SeletorSigtap name="procedimentoSolicitado" placeholder="Código SIGTAP" />
      </div>
      <div className="sm:col-span-4 space-y-2"><FormFeedback estado={e} /><button disabled={p || livres.length === 0} className={btnPrimary}>Internar paciente</button></div>
    </FormSeguro>
  );
}

export function FormTransferencia({ internados, livres }: { internados: OpLeito[]; livres: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(transferencia, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Transferir de leito">
      <label className={labelCls}>Internação *<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={labelCls}>Leito de destino *<Leitos nome="leitoDestinoId" leitos={livres} /></label>
      <div className="flex items-end"><button disabled={p || !internados.length || !livres.length} className={btnPrimary}>Transferir leito</button></div>
      <div className="sm:col-span-3"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}

const SAIDAS: [string, string][] = [
  ["11", "Alta curado"], ["12", "Alta melhorado"], ["14", "Alta a pedido"], ["15", "Alta com previsão de retorno"],
  ["16", "Alta por evasão"], ["18", "Alta por outros motivos"], ["19", "Alta de paciente agudo em psiquiatria"],
  ["31", "Transferência para outro estabelecimento"], ["32", "Transferência para internação domiciliar"],
  ["41", "Óbito com DO do médico assistente"], ["42", "Óbito com DO do IML"], ["43", "Óbito com DO do SVO"],
  ["51", "Encerramento administrativo"],
  ["61", "Alta da mãe/puérpera e do recém-nascido"], ["62", "Alta da mãe/puérpera e permanência do recém-nascido"],
  ["63", "Alta da mãe/puérpera e óbito do recém-nascido"], ["64", "Alta da mãe/puérpera com óbito fetal"],
  ["65", "Óbito da gestante e do concepto"], ["66", "Óbito da mãe/puérpera e alta do recém-nascido"],
  ["67", "Óbito da mãe/puérpera e permanência do recém-nascido"],
];
const MOTIVOS_OBITO = new Set(["41", "42", "43", "63", "64", "65", "66", "67"]);

export function FormAlta({ internados }: { internados: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(alta, {});
  const [motivo, setMotivo] = useState("12");
  const ehObito = MOTIVOS_OBITO.has(motivo);

  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Dar alta">
      <label className={labelCls}>Internação *<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={labelCls}>
        Tipo de saída *
        <select name="motivo" className={selectCls} value={motivo} onChange={(ev) => setMotivo(ev.target.value)}>
          {SAIDAS.map(([v, t]) => <option key={v} value={v}>{v} · {t}</option>)}
        </select>
      </label>
      {ehObito ? (
        <>
          <label className={labelCls}>
            Tipo de óbito
            <select name="tipoObito" defaultValue="" required className={selectCls}>
              <option value="">Selecione…</option>
              <option value="1">Menos de 48 horas</option>
              <option value="2">Mais de 48 horas</option>
            </select>
          </label>
          <label className={labelCls}>CID da causa da morte<input name="cidCausaMorte" required className={inputCls} /></label>
        </>
      ) : (
        <div className="hidden sm:block" />
      )}
      <label className={labelCls}>CID-10 principal na alta<input name="cidPrincipal" className={inputCls} /></label>
      <label className={labelCls}>CID-10 secundário<input name="cidSecundario" className={inputCls} /></label>
      <label className={labelCls}>CID-10 causas associadas<input name="cidCausasAssociadas" className={inputCls} /></label>
      <label className={`${labelCls} sm:col-span-2`}>Observações<input name="observacao" className={inputCls} /></label>
      <div className="flex items-end"><button disabled={p || !internados.length} className={btnPrimary}>Dar alta</button></div>
      <div className="sm:col-span-3"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}

export function FormResponsavel({ internados, medicos }: { internados: OpLeito[]; medicos: OpLeito[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(trocarResponsavel, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-3" aria-label="Transferir profissional responsável">
      <label className={labelCls}>Internação *<Leitos nome="internacaoId" leitos={internados} /></label>
      <label className={labelCls}>Novo responsável *<Leitos nome="medicoId" leitos={medicos} /></label>
      <div className="flex items-end"><button disabled={p || !internados.length} className={btnPrimary}>Transferir responsável</button></div>
      <div className="sm:col-span-3"><FormFeedback estado={e} /></div>
    </FormSeguro>
  );
}
