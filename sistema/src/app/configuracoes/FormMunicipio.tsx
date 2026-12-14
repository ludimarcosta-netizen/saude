"use client";
import { useActionState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { btnPrimary, FormFeedback, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
import type { ConfigMunicipio } from "@/server/municipio";
import { atualizarMunicipio, type EstadoMunicipio } from "./actions";

const FUSOS_BRASIL: [string, string][] = [
  ["America/Sao_Paulo", "America/Sao_Paulo (Brasília — SP, GO, MG, RJ, RS, PR, SC, ES, DF)"],
  ["America/Manaus", "America/Manaus (AM — exceto extremo oeste)"],
  ["America/Cuiaba", "America/Cuiaba (MT)"],
  ["America/Campo_Grande", "America/Campo_Grande (MS)"],
  ["America/Porto_Velho", "America/Porto_Velho (RO)"],
  ["America/Boa_Vista", "America/Boa_Vista (RR)"],
  ["America/Rio_Branco", "America/Rio_Branco (AC e extremo oeste AM)"],
  ["America/Belem", "America/Belem (PA leste, AP)"],
  ["America/Fortaleza", "America/Fortaleza (CE, MA, PB, PI, RN)"],
  ["America/Recife", "America/Recife (PE)"],
  ["America/Bahia", "America/Bahia (BA)"],
  ["America/Noronha", "America/Noronha (Fernando de Noronha)"],
];

export function FormMunicipio({ cfg }: { cfg: ConfigMunicipio }) {
  const [estado, acao, pendente] = useActionState<EstadoMunicipio, FormData>(atualizarMunicipio, {});
  return (
    <FormSeguro action={acao} resetarAoSalvar={false} className="grid gap-4 sm:grid-cols-2" aria-label="Configurações do município">
      <label className={labelCls}>
        Nome do município *
        <input name="nome" required minLength={2} maxLength={120} defaultValue={cfg.nome} className={inputCls} />
      </label>
      <label className={labelCls}>
        UF (2 letras) *
        <input name="uf" required maxLength={2} defaultValue={cfg.uf} className={`${inputCls} uppercase font-mono`} />
      </label>
      <label className={labelCls}>
        Código IBGE (7 dígitos)
        <input name="ibge" inputMode="numeric" maxLength={7} defaultValue={cfg.ibge ?? ""} className={`${inputCls} font-mono`} />
      </label>
      <label className={labelCls}>
        CNPJ do Fundo/Prefeitura (14 dígitos)
        <input name="cnpj" inputMode="numeric" maxLength={14} defaultValue={cfg.cnpj ?? ""} className={`${inputCls} font-mono`} />
      </label>
      <label className={`${labelCls} sm:col-span-2`}>
        Órgão de saúde *
        <input name="orgaoSaude" required minLength={3} maxLength={180} defaultValue={cfg.orgaoSaude} className={inputCls} />
      </label>
      <label className={labelCls}>
        Sigla do órgão *
        <input name="siglaOrgao" required minLength={2} maxLength={20} defaultValue={cfg.siglaOrgao} className={inputCls} />
      </label>
      <label className={labelCls}>
        Fuso horário oficial *
        <select name="fusoHorario" defaultValue={cfg.fusoHorario} className={selectCls}>
          {FUSOS_BRASIL.map(([tz, rotulo]) => (
            <option key={tz} value={tz}>
              {rotulo}
            </option>
          ))}
        </select>
      </label>
      <label className={labelCls}>
        Telefone institucional
        <input name="telefone" maxLength={30} defaultValue={cfg.telefone ?? ""} className={inputCls} />
      </label>
      <label className={labelCls}>
        Endereço institucional
        <input name="endereco" maxLength={240} defaultValue={cfg.endereco ?? ""} className={inputCls} />
      </label>
      <div className="sm:col-span-2 space-y-3">
        <FormFeedback estado={estado} />
        <button disabled={pendente} className={btnPrimary}>
          {pendente ? "Salvando…" : "Salvar configurações"}
        </button>
      </div>
    </FormSeguro>
  );
}
