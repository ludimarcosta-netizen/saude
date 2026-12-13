"use client";
import type { ReactNode } from "react";

/** Moldura de cartão (85,6 × 54 mm) com botão de imprimir que some na impressão. */
export function CartaoImprimir({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[360px] p-6 text-black print:p-0">
      <style>{"@media print { @page { size: 85.6mm 54mm; margin: 0; } body { background: #fff !important; } }"}</style>
      <div className="mb-4 flex justify-end gap-2 print:hidden">
        <button onClick={() => window.print()} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Imprimir</button>
        <button onClick={() => window.close()} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Fechar</button>
      </div>
      <div className="h-[54mm] w-[85.6mm] overflow-hidden rounded-lg border border-black p-3 print:rounded-none print:border-0">{children}</div>
    </div>
  );
}
