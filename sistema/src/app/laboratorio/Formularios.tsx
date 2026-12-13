"use client";
import { useActionState } from "react";
import type { Estado } from "../pacientes/actions";
import type { LinhaModelo } from "@/server/laboratorio";
import { cancelar, coletar, entregar, pedirExame, resultado, resultadoEstruturado } from "./actions";

const campo = "mt-1 w-full rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none";
const rot = "block text-[13px] text-muted";
const btn = "rounded-full bg-accent px-5 py-2.5 text-[14px] text-white disabled:opacity-60";
const mini = "rounded-full bg-black/[.06] px-3 py-1 text-[13px]";
function Msg({ e }: { e: Estado }) {
  return <>{e.erro && <p role="alert" className="text-[13px] text-bad">{e.erro}</p>}{e.ok && <p role="status" className="text-[13px] text-ok">{e.ok}</p>}</>;
}

export function FormPedido() {
  const [e, a, p] = useActionState<Estado, FormData>(pedirExame, {});
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-3" aria-label="Pedir exame">
      <label className={`${rot} sm:col-span-2`}>Paciente (nome, CNS ou CPF)<input name="busca" required className={campo} /></label>
      <label className={rot}>Procedimento SIGTAP (grupo 02.02)<input name="procedimento" required inputMode="numeric" maxLength={10} placeholder="0202010015" className={campo} /></label>
      <label className={rot}>Criticidade<select name="criticidade" defaultValue="NORMAL" className={campo}><option value="NORMAL">Normal</option><option value="GESTANTE">Gestante</option><option value="URGENCIA">Urgência</option></select></label>
      <div className="sm:col-span-3 space-y-2"><Msg e={e} /><button disabled={p} className={btn}>Solicitar exame</button></div>
    </form>
  );
}
export function FormColeta({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(coletar, {});
  return <form action={a} className="flex items-center gap-2"><input type="hidden" name="id" value={id} /><select name="material" aria-label="Material de coleta" className="rounded-xl bg-black/[.06] px-2 py-1 text-[13px]"><option value="">Material…</option>{["SANGUE", "URINA", "FEZES", "ESCARRO", "SECRECAO", "SORO", "SWAB", "OUTRO"].map((m) => <option key={m} value={m}>{m.toLowerCase()}</option>)}</select><button disabled={p} className={mini}>Registrar coleta</button>{e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}</form>;
}
export function FormResultado({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(resultado, {});
  return (
    <form action={a} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input name="resultado" required placeholder="Resultado" aria-label="Resultado" className="w-28 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" />
      <input name="unidade" placeholder="Unidade" aria-label="Unidade" className="w-20 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" />
      <input name="referencia" placeholder="Referência" aria-label="Valor de referência" className="w-24 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" />
      <input name="metodo" placeholder="Método" aria-label="Método do exame" maxLength={100} className="w-28 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" />
      <button disabled={p} className={mini}>Lançar</button>
      {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}
    </form>
  );
}
/** Resultado por parâmetro, no modelo de laudo do exame: uma linha por campo, com a unidade e a referência do paciente (idade e sexo). */
export function FormResultadoModelo({ id, modelo }: { id: string; modelo: LinhaModelo[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(resultadoEstruturado, {});
  return (
    <details className="w-full">
      <summary className={`${mini} inline-block cursor-pointer`}>Lançar resultado ({modelo.filter((l) => l.digitavel).length} parâmetro(s))</summary>
      <form action={a} className="mt-2 space-y-2">
        <input type="hidden" name="id" value={id} />
        <table className="w-full border-collapse text-[12px]">
          <thead><tr className="bg-gradient-to-b from-[#f4f8fc] to-[#d5e2ef] text-left"><th className="border border-[#b9cadb] px-1">Parâmetro</th><th className="border border-[#b9cadb] px-1">Resultado</th><th className="border border-[#b9cadb] px-1">Unidade</th><th className="border border-[#b9cadb] px-1">Referência</th></tr></thead>
          <tbody>{modelo.map((l) => (
            <tr key={l.ordem} className="border-b border-[#dfe8f1]">
              <td className={`px-1 ${l.negrito ? "font-bold" : ""}`} style={{ paddingLeft: 4 + l.identacao * 14 }}>{l.campo}</td>
              <td className="px-1">{l.digitavel && <input name={`v_${l.ordem}`} maxLength={200} defaultValue={l.valorPadrao ?? ""} aria-label={l.campo} className="w-32 rounded bg-black/[.06] px-1 py-0.5" />}</td>
              <td className="px-1 text-muted">{l.unidade ?? ""}</td><td className="px-1 text-muted">{l.referencia ?? ""}</td>
            </tr>))}</tbody>
        </table>
        <div className="flex items-center gap-2"><input name="metodo" placeholder="Método" aria-label="Método do exame" maxLength={100} className="w-40 rounded-xl bg-black/[.06] px-2 py-1 text-[12px]" /><button disabled={p} className={mini}>Lançar</button>{e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}</div>
      </form>
    </details>
  );
}
export function FormCancelar({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(cancelar, {});
  return <form action={a} className="flex items-center gap-2"><input type="hidden" name="id" value={id} /><input name="motivo" required minLength={3} placeholder="Motivo" aria-label="Motivo do cancelamento" className="w-28 rounded-xl bg-black/[.06] px-2 py-1 text-[13px]" /><button disabled={p} className={mini}>Cancelar exame</button>{e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}</form>;
}
export function FormEntrega({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(entregar, {});
  return <form action={a} className="flex items-center gap-2"><input type="hidden" name="id" value={id} /><button disabled={p} className={mini}>Entregue</button>{e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}</form>;
}
