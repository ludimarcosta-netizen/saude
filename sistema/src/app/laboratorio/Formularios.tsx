"use client";
import { useActionState, useState } from "react";
import { FormSeguro } from "@/components/ui/FormPreservavel";
import { Modal } from "@/components/ui/Modal";
import { SeletorPaciente, SeletorSigtap } from "@/components/ui/Seletores";
import { btnDanger, btnPrimary, btnSm, btnSmPrimary, FormFeedback, inputCls, labelCls, selectCls, textareaCls } from "@/components/ui/primitives";
import type { LinhaModelo } from "@/server/laboratorio";
import type { Estado } from "../pacientes/actions";
import { cancelar, coletar, entregar, pedirExame, resultado, resultadoEstruturado } from "./actions";

export function FormPedido() {
  const [e, a, p] = useActionState<Estado, FormData>(pedirExame, {});
  const [tipo, setTipo] = useState<"LABORATORIAL" | "IMAGEM">("LABORATORIAL");
  return (
    <FormSeguro action={a} resetKey={e.ok} className="grid gap-3 sm:grid-cols-4" aria-label="Pedir exame">
      <div className={`${labelCls} sm:col-span-2`}>
        <span>Paciente (nome, CNS ou CPF) *</span>
        <SeletorPaciente name="busca" modo="busca" required placeholder="Buscar cidadão…" />
      </div>
      <label className={labelCls}>
        Tipo de exame
        <select name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value as "LABORATORIAL" | "IMAGEM")} className={selectCls}>
          <option value="LABORATORIAL">Laboratorial (02.02)</option>
          <option value="IMAGEM">Imagem / SADT (02.*)</option>
        </select>
      </label>
      <label className={labelCls}>
        Criticidade
        <select name="criticidade" defaultValue="NORMAL" className={selectCls}>
          <option value="NORMAL">Normal</option>
          <option value="GESTANTE">Gestante</option>
          <option value="URGENCIA">Urgência</option>
        </select>
      </label>
      <div className={`${labelCls} sm:col-span-2`}>
        <span>{tipo === "IMAGEM" ? "Procedimento SIGTAP (grupo 02.*, exceto 02.02) *" : "Procedimento SIGTAP (grupo 02.02) *"}</span>
        <SeletorSigtap name="procedimento" required placeholder={tipo === "IMAGEM" ? "0204030170" : "0202010015"} />
      </div>
      <label className={labelCls}>
        Prestador destino (opcional)
        <input name="prestadorDestino" maxLength={150} placeholder="Clínica / Hospital" className={inputCls} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={labelCls}>
          Data prevista
          <input type="date" name="dataPrevista" className={inputCls} />
        </label>
        <label className={labelCls}>
          Hora
          <input type="time" name="horaPrevista" className={inputCls} />
        </label>
      </div>
      <div className="sm:col-span-4 space-y-2">
        <FormFeedback estado={e} />
        <button disabled={p} className={btnPrimary}>
          {p ? "Solicitando…" : "Solicitar exame"}
        </button>
      </div>
    </FormSeguro>
  );
}

export function FormColeta({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(coletar, {});
  return (
    <form action={a} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select name="material" aria-label="Material de coleta" className={`${selectCls} !mt-0 !w-36 !py-1 !text-[12px]`}>
        <option value="">Material…</option>
        {["SANGUE", "URINA", "FEZES", "ESCARRO", "SECRECAO", "SORO", "SWAB", "OUTRO"].map((m) => (
          <option key={m} value={m}>
            {m.toLowerCase()}
          </option>
        ))}
      </select>
      <button disabled={p} className={btnSmPrimary}>
        Registrar coleta
      </button>
      {e.erro && (
        <span role="alert" className="text-[12px] text-bad">
          {e.erro}
        </span>
      )}
    </form>
  );
}

export function FormResultado({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(resultado, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input name="resultado" required placeholder="Resultado" aria-label="Resultado" className={`${inputCls} !mt-0 !w-28 !py-1 !text-[12px]`} />
      <input name="unidade" placeholder="Unidade" aria-label="Unidade" className={`${inputCls} !mt-0 !w-20 !py-1 !text-[12px]`} />
      <input name="referencia" placeholder="Referência" aria-label="Valor de referência" className={`${inputCls} !mt-0 !w-28 !py-1 !text-[12px]`} />
      <input name="metodo" placeholder="Método" aria-label="Método do exame" maxLength={100} className={`${inputCls} !mt-0 !w-28 !py-1 !text-[12px]`} />
      <button disabled={p} className={btnSmPrimary}>
        Lançar
      </button>
      {e.erro && (
        <span role="alert" className="text-[12px] text-bad">
          {e.erro}
        </span>
      )}
    </FormSeguro>
  );
}

export function FormLaudoImagem({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(resultado, {});
  return (
    <FormSeguro action={a} resetKey={e.ok} className="mt-2 grid w-full gap-2 rounded-lg border border-hairline bg-surface-soft/50 p-3">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="resultado" placeholder="Conclusão curta (opcional)" maxLength={200} className={`${inputCls} !mt-0 !py-1.5 !text-[12px]`} />
        <input name="metodo" placeholder="Método / equipamento" maxLength={100} className={`${inputCls} !mt-0 !py-1.5 !text-[12px]`} />
      </div>
      <textarea
        name="laudoTexto"
        required
        rows={3}
        maxLength={8000}
        placeholder="Texto completo do laudo de imagem / exame…"
        className={`${textareaCls} !mt-0 !text-[12px]`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={p} className={btnSmPrimary}>
          {p ? "Liberando…" : "Liberar laudo"}
        </button>
        {e.erro && <span role="alert" className="text-[12px] text-bad">{e.erro}</span>}
      </div>
    </FormSeguro>
  );
}

export function FormResultadoModelo({ id, modelo }: { id: string; modelo: LinhaModelo[] }) {
  const [e, a, p] = useActionState<Estado, FormData>(resultadoEstruturado, {});
  return (
    <details className="w-full">
      <summary className={`${btnSmPrimary} inline-flex cursor-pointer`}>
        Lançar resultado ({modelo.filter((l) => l.digitavel).length} parâmetro(s))
      </summary>
      <FormSeguro action={a} resetKey={e.ok} className="mt-3 space-y-3">
        <input type="hidden" name="id" value={id} />
        <div className="overflow-x-auto rounded-lg border border-hairline">
          <table className="w-full text-left text-[12px]">
            <thead>
              <tr className="border-b border-hairline bg-surface-soft text-ink-secondary">
                <th className="px-2.5 py-2">Parâmetro</th>
                <th className="px-2.5 py-2">Resultado</th>
                <th className="px-2.5 py-2">Unidade</th>
                <th className="px-2.5 py-2">Referência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {modelo.map((l) => (
                <tr key={l.ordem}>
                  <td className={`px-2.5 py-1.5 ${l.negrito ? "font-semibold" : ""}`} style={{ paddingLeft: 10 + l.identacao * 14 }}>
                    {l.campo}
                  </td>
                  <td className="px-2.5 py-1.5">
                    {l.digitavel && (
                      <input
                        name={`v_${l.ordem}`}
                        maxLength={200}
                        defaultValue={l.valorPadrao ?? ""}
                        aria-label={l.campo}
                        className={`${inputCls} !mt-0 !w-36 !py-1 !text-[12px]`}
                      />
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 text-muted">{l.unidade ?? ""}</td>
                  <td className="px-2.5 py-1.5 text-muted">{l.referencia ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input name="metodo" placeholder="Método" aria-label="Método do exame" maxLength={100} className={`${inputCls} !mt-0 !w-44 !py-1.5 !text-[12px]`} />
          <button disabled={p} className={btnSmPrimary}>
            Lançar resultado
          </button>
          {e.erro && (
            <span role="alert" className="text-[12px] text-bad">
              {e.erro}
            </span>
          )}
        </div>
      </FormSeguro>
    </details>
  );
}

export function FormCancelar({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(cancelar, {});
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={`${btnSm} border-red-200 text-bad hover:bg-red-50`}>
        Cancelar exame
      </button>
      <Modal aberto={aberto} aoFechar={() => setAberto(false)} titulo="Confirmar cancelamento de exame">
        <FormSeguro action={a} resetKey={e.ok} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <label className={labelCls}>
            Motivo do cancelamento *
            <input name="motivo" required minLength={3} placeholder="Informe o motivo…" className={inputCls} />
          </label>
          <FormFeedback estado={e} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAberto(false)} className={btnSm}>
              Fechar
            </button>
            <button disabled={p} className={btnDanger}>
              {p ? "Cancelando…" : "Confirmar cancelamento"}
            </button>
          </div>
        </FormSeguro>
      </Modal>
    </>
  );
}

export function FormEntrega({ id }: { id: string }) {
  const [e, a, p] = useActionState<Estado, FormData>(entregar, {});
  return (
    <form action={a} className="inline-flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <button disabled={p} className={btnSmPrimary}>
        Confirmar entrega
      </button>
      {e.erro && (
        <span role="alert" className="text-[12px] text-bad">
          {e.erro}
        </span>
      )}
    </form>
  );
}
