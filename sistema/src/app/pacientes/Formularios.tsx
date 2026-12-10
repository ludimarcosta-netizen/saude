"use client";
import { useActionState } from "react";
import { atender, cadastrar, vacinar, type Estado } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-4 py-3 text-[17px] text-ink outline-none";
const rotulo = "block text-[14px] text-muted";

function Msg({ e }: { e: Estado }) {
  return (<>
    {e.erro && <p role="alert" className="text-[14px] text-bad">{e.erro}</p>}
    {e.ok && <p role="status" className="text-[14px] text-ok">{e.ok}</p>}
  </>);
}
const botao = "rounded-full bg-accent px-5 py-2.5 text-[15px] text-white disabled:opacity-60";

export function FormCidadao() {
  const [e, acao, p] = useActionState<Estado, FormData>(cadastrar, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2" aria-label="Novo paciente">
      <label className={`${rotulo} sm:col-span-2`}>Nome completo<input name="nome" required className={campo} /></label>
      <label className={rotulo}>Nome social<input name="nomeSocial" className={campo} /></label>
      <label className={rotulo}>Nome da mãe<input name="nomeMae" className={campo} /></label>
      <label className={rotulo}>Nascimento<input name="nascimento" type="date" required className={campo} /></label>
      <label className={rotulo}>Sexo
        <select name="sexo" className={campo}><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado</option></select></label>
      <label className={rotulo}>CNS<input name="cns" inputMode="numeric" className={campo} /></label>
      <label className={rotulo}>CPF<input name="cpf" inputMode="numeric" className={campo} /></label>
      <div className="sm:col-span-2 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>{p ? "Salvando…" : "Cadastrar"}</button></div>
    </form>
  );
}

export function FormVacina({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(vacinar, {});
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2" aria-label="Registrar vacina">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>Imunobiológico (código)<input name="imunobiologico" required className={campo} /></label>
      <label className={rotulo}>Dose<input name="dose" required className={campo} /></label>
      <label className={rotulo}>Lote<input name="lote" required className={campo} /></label>
      <label className={rotulo}>Data de aplicação<input name="aplicadaEm" type="date" required className={campo} /></label>
      <details className="sm:col-span-2 rounded-xl bg-black/[.04] p-3 text-[14px]">
        <summary className="cursor-pointer text-muted">Dados para envio à RNDS (obrigatórios fora do modo de teste)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={rotulo}>Fabricante (código PNI)<input name="fabricante" inputMode="numeric" className={campo} /></label>
          <label className={rotulo}>Validade do lote<input name="validadeLote" type="date" className={campo} /></label>
          <label className={rotulo}>Estratégia de vacinação (código)<input name="estrategia" className={campo} /></label>
          <label className={rotulo}>Grupo de atendimento (código)<input name="grupoAtendimento" className={campo} /></label>
          <label className={rotulo}>Local de aplicação (código)<input name="localAplicacao" className={campo} /></label>
          <label className={rotulo}>Via de administração (código)<input name="viaAdministracao" className={campo} /></label>
          <label className={rotulo}>Condição maternal (código)<input name="condicaoMaternal" className={campo} /></label>
        </div>
      </details>
      <div className="sm:col-span-2 space-y-2"><Msg e={e} /><button disabled={p} className={botao}>{p ? "Registrando…" : "Registrar dose"}</button></div>
    </form>
  );
}

export function FormAtendimento({ cidadaoId }: { cidadaoId: string }) {
  const [e, acao, p] = useActionState<Estado, FormData>(atender, {});
  const area = `${campo} min-h-20`;
  return (
    <form action={acao} className="grid gap-3" aria-label="Novo atendimento">
      <input type="hidden" name="cidadaoId" value={cidadaoId} />
      <label className={rotulo}>S — Subjetivo (queixa, história)<textarea name="subjetivo" className={area} /></label>
      <label className={rotulo}>O — Objetivo (exame físico, sinais vitais)<textarea name="objetivo" className={area} /></label>
      <label className={rotulo}>A — Avaliação<textarea name="avaliacao" className={area} /></label>
      <label className={rotulo}>P — Plano (conduta)<textarea name="plano" className={area} /></label>
      <div className="flex flex-wrap gap-3">
        <label className={rotulo}>CID-10 (opcional)<input name="cid10" className={`${campo} sm:w-40`} placeholder="Ex.: R51" /></label>
        <label className={rotulo}>Procedimento SIGTAP (faturamento)<input name="procedimento" inputMode="numeric" className={`${campo} sm:w-56`} placeholder="Ex.: 0301010072" /></label>
      </div>
      <Msg e={e} />
      <div className="flex gap-2">
        <button name="intent" value="finalizar" disabled={p} className={botao}>Finalizar atendimento</button>
        <button name="intent" value="rascunho" disabled={p} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[15px] disabled:opacity-60">Salvar rascunho</button>
      </div>
    </form>
  );
}
