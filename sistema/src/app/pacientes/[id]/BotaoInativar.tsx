"use client";
import { useRef, useState } from "react";
import { ConfirmModal } from "@/components/ui/Modal";
import { btnSm } from "@/components/ui/primitives";

export function BotaoInativar({
  cidadaoId,
  nome,
  excluirAction,
}: {
  cidadaoId: string;
  nome: string;
  excluirAction: (fd: FormData) => Promise<void>;
}) {
  const [aberto, setAberto] = useState(false);
  const [pendente, setPendente] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <>
      <form ref={formRef} action={excluirAction}>
        <input type="hidden" name="id" value={cidadaoId} />
      </form>
      <button type="button" onClick={() => setAberto(true)} className={`${btnSm} border-red-200 text-bad hover:bg-red-50`}>
        Inativar cadastro
      </button>
      <ConfirmModal
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        carregando={pendente}
        titulo="Inativar cadastro do cidadão"
        mensagem={`Deseja inativar o cadastro de "${nome}"? Os registros históricos permanecem preservados (exclusão lógica).`}
        rotuloConfirmar="Inativar cadastro"
        aoConfirmar={() => {
          setPendente(true);
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}
