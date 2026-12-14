"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { ConfirmModal } from "@/components/ui/Modal";
import { btnPrimary, FormFeedback } from "@/components/ui/primitives";
import type { Estado } from "../pacientes/actions";
import { fecharCompetencia } from "./actions";

export function BotaoFecharCompetencia({ competencia, mes }: { competencia: string; mes: string }) {
  const [estado, acao, pendente] = useActionState<Estado, FormData>(fecharCompetencia, {});
  const [aberto, setAberto] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={btnPrimary} disabled={pendente}>
        Fechar competência
      </button>
      <FormFeedback estado={estado} />
      <form ref={formRef} className="hidden">
        <input type="hidden" name="competencia" value={competencia} />
      </form>
      <ConfirmModal
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        carregando={pendente}
        titulo={`Fechar competência ${mes}`}
        mensagem={`Deseja fechar a competência ${mes}? Todos os registros em aberto serão vinculados a este lote de fechamento e a competência ficará marcada como fechada.`}
        rotuloConfirmar="Confirmar fechamento"
        aoConfirmar={() => {
          const fd = new FormData();
          fd.set("competencia", competencia);
          setAberto(false);
          startTransition(() => acao(fd));
        }}
      />
    </>
  );
}
