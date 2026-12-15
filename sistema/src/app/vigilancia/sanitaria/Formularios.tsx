"use client";
import { useActionState } from "react";
import type { Estado } from "../../pacientes/actions";
import { concluir, novaVisita, novoEstabelecimento, subirFotoVisita } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[14px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2 text-[14px] text-white disabled:opacity-60";
export type Opcao = { id: string; nome: string };

function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}
function Procedimentos({ procedimentos }: { procedimentos: Opcao[] }) {
  return (
    <fieldset className="sm:col-span-2"><legend className="text-[13px] text-muted">Procedimentos realizados (visita realizada)</legend>
      <div className="mt-1 max-h-40 space-y-0.5 overflow-y-auto rounded-xl bg-black/[.04] p-2 text-[13px]">
        {procedimentos.map((p) => <label key={p.id} className="flex items-start gap-1.5"><input type="checkbox" name="procedimentos" value={p.id} className="mt-1" /><span>{p.id} · {p.nome}</span></label>)}
      </div></fieldset>
  );
}

export function FormEstabelecimento() {
  const [e, a, p] = useActionState<Estado, FormData>(novoEstabelecimento, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Novo estabelecimento">
      <label className={rot}>Pessoa<select name="tipoPessoa" defaultValue="J" className={campo}><option value="J">Jurídica</option><option value="F">Física</option></select></label>
      <label className={`${rot} sm:col-span-2`}>Nome / razão social *<input name="nome" required minLength={3} maxLength={200} className={campo} /></label>
      <label className={rot}>CNPJ / CPF<input name="documento" inputMode="numeric" className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Nome fantasia<input name="nomeFantasia" maxLength={200} className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Proprietário<input name="proprietario" maxLength={200} className={campo} /></label>
      <label className={rot}>Alvará nº<input name="alvara" maxLength={30} className={campo} /></label>
      <label className={rot}>Inscrição municipal<input name="inscricaoMunicipal" maxLength={30} className={campo} /></label>
      <label className={rot}>Área (m²)<input name="areaM2" inputMode="decimal" className={campo} /></label>
      <label className={rot}>CNAEs (7 dígitos, separados por vírgula)<input name="cnaes" className={campo} /></label>
      <label className={rot}>Contato<input name="contato" maxLength={100} className={campo} /></label>
      <label className={rot}>Telefone<input name="telefone1" maxLength={20} className={campo} /></label>
      <label className={rot}>E-mail<input name="email" type="email" maxLength={120} className={campo} /></label>
      <label className={rot}>CEP<input name="cep" inputMode="numeric" maxLength={9} className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Logradouro<input name="logradouro" maxLength={200} className={campo} /></label>
      <label className={rot}>Nº<input name="numero" maxLength={20} className={campo} /></label>
      <label className={rot}>Bairro<input name="bairro" maxLength={100} className={campo} /></label>
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Cadastrar estabelecimento</button></div>
    </form>
  );
}

export function FormVisita({ estabelecimentos, agentes, procedimentos, hoje }: { estabelecimentos: Opcao[]; agentes: Opcao[]; procedimentos: Opcao[]; hoje: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(novaVisita, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-4" aria-label="Registrar visita">
      <label className={`${rot} sm:col-span-2`}>Estabelecimento *<select name="estabelecimentoVisaId" required defaultValue="" className={campo}><option value="">—</option>{estabelecimentos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
      <label className={rot}>Data *<input name="data" type="date" required defaultValue={hoje} className={campo} /></label>
      <label className={rot}>Hora<input name="hora" type="time" className={campo} /></label>
      <label className={rot}>Situação<select name="situacao" defaultValue="REALIZADA" className={campo}><option value="REALIZADA">Realizada</option><option value="AGENDADA">Agendada</option></select></label>
      <label className={rot}>Processo nº<input name="processo" maxLength={40} className={campo} /></label>
      <label className={`${rot} sm:col-span-2`}>Observação<input name="observacao" maxLength={500} className={campo} /></label>
      <fieldset className="sm:col-span-2"><legend className="text-[13px] text-muted">Agentes</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">{agentes.map((g) => <label key={g.id} className="flex items-center gap-1"><input type="checkbox" name="agentes" value={g.id} />{g.nome}</label>)}</div></fieldset>
      <Procedimentos procedimentos={procedimentos} />
      <div className="sm:col-span-4 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Registrar visita</button></div>
    </form>
  );
}

export function FormConcluir({ id, procedimentos }: { id: string; procedimentos: Opcao[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(concluir, {});
  return (
    <details><summary className="cursor-pointer text-[12px] text-accent">Concluir</summary>
      <form action={a} className="mt-2 space-y-2"><input type="hidden" name="id" value={id} /><Procedimentos procedimentos={procedimentos} />
        <button disabled={p} className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Concluir visita</button><Msg e={e} /></form></details>
  );
}

export function FormFotoVisita({ visitaId }: { visitaId: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(subirFotoVisita, {});
  return (
    <form action={a} className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
      <input type="hidden" name="visitaId" value={visitaId} />
      <input type="file" name="arquivo" required accept=".jpg,.jpeg,.png" className="max-w-44 text-[11px]" />
      <input name="descricao" maxLength={300} placeholder="Legenda (opcional)" className="w-28 rounded bg-black/[.06] px-2 py-0.5 text-[11px]" />
      <button disabled={p} className="rounded bg-black/[.08] px-2 py-0.5 text-[11px] hover:bg-black/[.14]">
        {p ? "Enviando…" : "Anexar foto"}
      </button>
      {e.erro && <span role="alert" className="text-bad">{e.erro}</span>}
      {e.ok && <span role="status" className="text-ok">{e.ok}</span>}
    </form>
  );
}
