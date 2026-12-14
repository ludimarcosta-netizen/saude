"use client";
import { useEffect, type ReactNode } from "react";
import { btnDanger, btnSecondary } from "./primitives";

export function Modal({
  aberto,
  aoFechar,
  titulo,
  largura = "md",
  children,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: string;
  largura?: "md" | "lg";
  children: ReactNode;
}) {
  useEffect(() => {
    if (!aberto) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") aoFechar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aberto, aoFechar]);

  if (!aberto) return null;
  const max = largura === "lg" ? "max-w-2xl" : "max-w-md";
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget) aoFechar();
      }}
    >
      <div className={`w-full ${max} max-h-[90dvh] overflow-y-auto rounded-xl border border-hairline bg-card shadow-lg`}>
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
          <h3 className="text-[15px] font-semibold text-ink">{titulo}</h3>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="rounded-md px-2 py-1 text-[14px] text-muted hover:bg-surface-soft hover:text-ink"
          >
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  aberto,
  aoFechar,
  aoConfirmar,
  titulo,
  mensagem,
  rotuloConfirmar = "Confirmar",
  carregando = false,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoConfirmar: () => void;
  titulo: string;
  mensagem: string;
  rotuloConfirmar?: string;
  carregando?: boolean;
}) {
  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={titulo} largura="md">
      <p className="text-[14px] text-ink-secondary">{mensagem}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={aoFechar} className={btnSecondary} disabled={carregando}>
          Cancelar
        </button>
        <button type="button" onClick={aoConfirmar} className={btnDanger} disabled={carregando}>
          {carregando ? "Processando…" : rotuloConfirmar}
        </button>
      </div>
    </Modal>
  );
}
