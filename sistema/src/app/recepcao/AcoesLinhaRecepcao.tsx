"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ConfirmModal, Modal } from "@/components/ui/Modal";
import { btnPrimary, btnSm, btnSmPrimary, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
import { linha } from "./actions";

export function AcoesLinhaRecepcao({
  id,
  volta,
  paciente,
  situacao,
  temProcedimento,
  executores,
  escreve,
  chama,
  hoje,
}: {
  id: string;
  volta: string;
  paciente: string;
  situacao: string;
  temProcedimento: boolean;
  executores: { id: string; nome: string }[];
  escreve: boolean;
  chama: boolean;
  hoje: string;
}) {
  const [modal, setModal] = useState<"agendar" | "chamar" | "atendido" | "encerrar" | null>(null);
  const [confirm, setConfirm] = useState<"cancelar-chegada" | "excluir" | null>(null);
  const confirmFormRef = useRef<HTMLFormElement>(null);

  const aberta = situacao === "SOLICITADO" || situacao === "AGENDADO";

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <Link href={`/recepcao/${id}`} className={btnSm}>
          Histórico
        </Link>
        {escreve && aberta && (
          <form action={linha}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="volta" value={volta} />
            <input type="hidden" name="acao" value="chegou" />
            <button className={btnSmPrimary}>Chegou</button>
          </form>
        )}
        {escreve && aberta && (
          <button type="button" onClick={() => setModal("agendar")} className={btnSm}>
            {situacao === "AGENDADO" ? "Reagendar" : "Agendar"}
          </button>
        )}
        {chama && situacao === "AGUARDANDO" && (
          <button type="button" onClick={() => setModal("chamar")} className={btnSmPrimary}>
            Chamar
          </button>
        )}
        {escreve && (aberta || situacao === "AGUARDANDO") && (
          temProcedimento ? (
            <button type="button" onClick={() => setModal("atendido")} className={btnSm}>
              Atendido
            </button>
          ) : (
            <form action={linha}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="volta" value={volta} />
              <input type="hidden" name="acao" value="atendido" />
              <button className={btnSm}>Atendido</button>
            </form>
          )
        )}
        {escreve && situacao === "AGUARDANDO" && (
          <form action={linha}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="volta" value={volta} />
            <input type="hidden" name="acao" value="evadiu" />
            <button className={btnSm}>Evadiu</button>
          </form>
        )}
        {escreve && situacao === "AGUARDANDO" && (
          <button type="button" onClick={() => setConfirm("cancelar-chegada")} className={btnSm}>
            Cancelar chegada
          </button>
        )}
        {escreve && (aberta || situacao === "AGUARDANDO") && (
          <button type="button" onClick={() => setModal("encerrar")} className={btnSm}>
            Encerrar
          </button>
        )}
        {escreve && aberta && (
          <button type="button" onClick={() => setConfirm("excluir")} className={`${btnSm} border-red-200 text-bad hover:bg-red-50`}>
            Excluir
          </button>
        )}
      </div>

      <Modal aberto={modal === "agendar"} aoFechar={() => setModal(null)} titulo={`${situacao === "AGENDADO" ? "Reagendar" : "Agendar"} · ${paciente}`}>
        <form action={linha} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="volta" value={volta} />
          <input type="hidden" name="acao" value="agendar" />
          <label className={labelCls}>
            Data *
            <input type="date" name="data" min={hoje} required className={inputCls} />
          </label>
          <label className={labelCls}>
            Hora *
            <input type="time" name="hora" required className={inputCls} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className={btnSm}>Cancelar</button>
            <button className={btnPrimary}>Salvar agendamento</button>
          </div>
        </form>
      </Modal>

      <Modal aberto={modal === "chamar"} aoFechar={() => setModal(null)} titulo={`Chamar no painel · ${paciente}`}>
        <form action={linha} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="volta" value={volta} />
          <input type="hidden" name="acao" value="chamar" />
          <label className={labelCls}>
            Local / Sala *
            <input name="local" required maxLength={30} placeholder="Ex.: Sala de Vacina" className={inputCls} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className={btnSm}>Cancelar</button>
            <button className={btnPrimary}>Chamar agora</button>
          </div>
        </form>
      </Modal>

      <Modal aberto={modal === "atendido"} aoFechar={() => setModal(null)} titulo={`Registrar atendimento · ${paciente}`}>
        <form action={linha} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="volta" value={volta} />
          <input type="hidden" name="acao" value="atendido" />
          <label className={labelCls}>
            Profissional executor
            <select name="executor" defaultValue="" className={selectCls}>
              <option value="">Eu (profissional logado)</option>
              {executores.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className={btnSm}>Cancelar</button>
            <button className={btnPrimary}>Confirmar atendimento</button>
          </div>
        </form>
      </Modal>

      <Modal aberto={modal === "encerrar"} aoFechar={() => setModal(null)} titulo={`Encerrar solicitação · ${paciente}`}>
        <form action={linha} className="space-y-4">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="volta" value={volta} />
          <input type="hidden" name="acao" value="encerrar" />
          <label className={labelCls}>
            Motivo do encerramento *
            <input name="motivo" required minLength={3} maxLength={500} placeholder="Descreva o motivo…" className={inputCls} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className={btnSm}>Cancelar</button>
            <button className={btnPrimary}>Encerrar</button>
          </div>
        </form>
      </Modal>

      <form ref={confirmFormRef} action={linha} className="hidden">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="volta" value={volta} />
        <input type="hidden" name="acao" value={confirm ?? ""} />
      </form>
      <ConfirmModal
        aberto={confirm !== null}
        aoFechar={() => setConfirm(null)}
        titulo={confirm === "excluir" ? "Excluir solicitação" : "Cancelar chegada"}
        mensagem={
          confirm === "excluir"
            ? `Excluir logicamente a solicitação de "${paciente}"?`
            : `Reverter a chegada de "${paciente}" para a situação anterior?`
        }
        rotuloConfirmar={confirm === "excluir" ? "Excluir" : "Confirmar"}
        aoConfirmar={() => {
          confirmFormRef.current?.requestSubmit();
        }}
      />
    </>
  );
}
