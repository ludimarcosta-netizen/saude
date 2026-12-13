"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import { novaEquipe, novaFamilia, novoMembro, riscoFamiliarAcao, salvarDomicilio } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";

const TIPOS_IMOVEL: [number, string][] = [[1, "Domicílio"], [2, "Comércio"], [3, "Terreno baldio"], [4, "Ponto estratégico"], [5, "Escola"], [6, "Creche"], [7, "Abrigo"], [8, "Instituição de longa permanência"], [9, "Unidade prisional"], [10, "Unidade de medida socioeducativa"], [11, "Delegacia"], [12, "Estabelecimento religioso"], [99, "Outros"]];
const MORADIA: [number, string][] = [[75, "Próprio"], [76, "Financiado"], [77, "Alugado"], [78, "Arrendado"], [79, "Cedido"], [80, "Ocupação"], [81, "Situação de rua"], [82, "Outra"], [204, "Temporária"]];

export function FormFamilia() {
  const [e, a, p] = useActionState<Estado, FormData>(novaFamilia, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-2" aria-label="Nova família">
      <label className={rot}>Responsável (CPF ou CNS)<input name="responsavel" required inputMode="numeric" className={campo} /></label>
      <label className={rot}>Nº do prontuário familiar<input name="numero" className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Outros membros (CPF ou CNS, separados por vírgula)<input name="membros" className={campo} /></label>
      <label className={rot}>Logradouro<input name="logradouro" className={campo} /></label>
      <label className={rot}>Número<input name="numeroEnd" className={campo} /></label>
      <label className={rot}>Complemento<input name="complemento" className={campo} /></label>
      <label className={rot}>Bairro<input name="bairro" className={campo} /></label>
      <label className={rot}>CEP<input name="cep" inputMode="numeric" className={campo} /></label>
      <label className={rot}>Microárea<input name="microarea" inputMode="numeric" maxLength={2} placeholder="01" className={campo} /></label>
      <label className={rot}>Tipo de imóvel<select name="tipoImovel" defaultValue="1" className={campo}>{TIPOS_IMOVEL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label className={rot}>Localização<select name="localizacao" defaultValue="83" className={campo}><option value="83">Urbana</option><option value="84">Rural</option><option value="205">Periurbana</option></select></label>
      <label className={rot}>Situação de moradia<select name="situacaoMoradia" defaultValue="" className={campo}><option value="">Não informada</option>{MORADIA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label className="flex items-center gap-2 pt-5 text-[15px]"><input type="checkbox" name="bolsaFamilia" />Beneficiária do Bolsa Família</label>
      <div className="sm:col-span-2 space-y-2">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}<button disabled={p} className={btn}>Cadastrar família</button></div>
    </form>
  );
}

type Dom = { id: string; microarea: string | null; tipoImovel: number | null; localizacao: number | null; situacaoMoradia: number | null };

export function FormDomicilio({ dom }: { dom: Dom }) {
  const [e, a, p] = useActionState<Estado, FormData>(salvarDomicilio, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Dados do domicílio">
      <input type="hidden" name="domicilioId" value={dom.id} />
      <label className={rot}>Microárea<input name="microarea" inputMode="numeric" maxLength={2} defaultValue={dom.microarea ?? ""} className={campo} /></label>
      <label className={rot}>Tipo de imóvel<select name="tipoImovel" defaultValue={dom.tipoImovel ?? ""} className={campo}><option value="">Não informado</option>{TIPOS_IMOVEL.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <label className={rot}>Localização<select name="localizacao" defaultValue={dom.localizacao ?? ""} className={campo}><option value="">Não informada</option><option value="83">Urbana</option><option value="84">Rural</option><option value="205">Periurbana</option></select></label>
      <label className={rot}>Situação de moradia<select name="situacaoMoradia" defaultValue={dom.situacaoMoradia ?? ""} className={campo}><option value="">Não informada</option>{MORADIA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <div className="sm:col-span-4 space-y-2">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}<button disabled={p} className={btn}>Salvar domicílio</button></div>
    </form>
  );
}

const CAMPOS_RISCO: [string, string, number][] = [["acamados", "Acamado", 3], ["deficientesFisicos", "Deficiente físico", 3], ["deficientesMentais", "Deficiente mental", 3], ["desnutricao", "Desnutrição grave", 3],
  ["dependentesQuimicos", "Dependente químico", 2], ["desempregados", "Desemprego", 2], ["analfabetos", "Analfabetismo", 1], ["menoresSeisMeses", "Menor de 6 meses", 1], ["maioresSetentaAnos", "Maior de 70 anos", 1],
  ["hipertensos", "Hipertensão arterial", 1], ["diabeticos", "Diabetes mellitus", 1], ["moradoresPorComodo", "Moradores por cômodo", 0]];
export function FormRiscoFamiliar({ familiaId }: { familiaId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(riscoFamiliarAcao, {});
  return (
    <form action={a} className="mt-2 grid gap-2 sm:grid-cols-4" aria-label="Risco familiar">
      <input type="hidden" name="familiaId" value={familiaId} />
      <label className="flex items-center gap-2 text-[13px] text-muted sm:col-span-4"><input type="checkbox" name="baixaCondicaoSaneamento" /> Baixa condição de saneamento (3 pontos)</label>
      {CAMPOS_RISCO.map(([n, t, pts]) => <label key={n} className={rot}>{t}{pts ? ` (×${pts})` : ""}<input name={n} inputMode="numeric" defaultValue="0" className={campo} /></label>)}
      <div className="flex items-end"><button disabled={p} className={btn}>Calcular e salvar</button></div>
      <div className="sm:col-span-4">{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</div>
    </form>
  );
}

function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}

/** Cadastro de equipe: o INE precisa ser o do CNES (o PEC recusa a ficha com INE que ele não conhece). */
export function FormEquipe() {
  const [e, a, p] = useActionState<Estado, FormData>(novaEquipe, {});
  return (
    <form action={a} className="flex flex-wrap items-end gap-3" aria-label="Nova equipe">
      <label className={rot}>INE (10 dígitos)<input name="ine" required inputMode="numeric" maxLength={10} className={`${campo} w-40`} /></label>
      <label className={`${rot} min-w-56 flex-1`}>Nome da equipe<input name="nome" required minLength={2} maxLength={100} className={campo} /></label>
      <button disabled={p} className={btn}>Cadastrar equipe</button><Msg e={e} />
    </form>
  );
}

export function FormMembro({ equipeId, profissionais, hoje }: { equipeId: string; profissionais: { id: string; nome: string }[]; hoje: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(novoMembro, {});
  return (
    <details className="mt-2"><summary className="cursor-pointer text-[13px] text-accent">Adicionar membro</summary>
      <form action={a} className="mt-2 flex flex-wrap items-end gap-3" aria-label="Adicionar membro à equipe">
        <input type="hidden" name="equipeId" value={equipeId} />
        <label className={rot}>Profissional<select name="usuarioId" required defaultValue="" className={campo}><option value="">—</option>{profissionais.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
        <label className={rot}>Microárea<input name="microarea" inputMode="numeric" maxLength={2} placeholder="00" className={`${campo} w-20`} /></label>
        <label className={rot}>Entrada<input name="entradaEm" type="date" max={hoje} defaultValue={hoje} className={campo} /></label>
        <label className="flex items-center gap-1 pb-2 text-[13px]"><input type="checkbox" name="equipeMinima" />Equipe mínima</label>
        <button disabled={p} className={btn}>Adicionar</button><Msg e={e} />
      </form></details>
  );
}
