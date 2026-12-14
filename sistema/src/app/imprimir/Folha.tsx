"use client";
import type { ReactNode } from "react";
import { useMunicipio } from "@/components/MunicipioContext";

/** Folha A4 para impressão: o botão some ao imprimir e a página perde margens do navegador. */
export function Folha({ titulo, unidade, cnes, children }: { titulo: string; unidade: string; cnes: string; children: ReactNode }) {
  const mun = useMunicipio();
  return (
    <div className="mx-auto max-w-[800px] bg-white p-10 text-[15px] leading-relaxed text-black print:p-0">
      <style>{"@media print { @page { size: A4; margin: 18mm; } body { background: #fff !important; } }"}</style>
      <div className="mb-6 flex justify-end gap-2 print:hidden">
        <button onClick={() => window.print()} className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Imprimir</button>
        <button onClick={() => window.close()} className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Fechar</button>
      </div>
      <header className="mb-8 border-b border-black pb-3 text-center">
        <p className="text-[13px] uppercase tracking-wide">{mun.orgaoSaude}</p>
        <p className="text-[17px] font-semibold">{unidade}</p>
        <p className="text-[12px]">CNES {cnes}</p>
      </header>
      <h1 className="mb-6 text-center text-[20px] font-semibold uppercase">{titulo}</h1>
      {children}
    </div>
  );
}

export function Assinatura({ nome, cns, cbo, data }: { nome: string; cns: string | null; cbo: string | null; data: string }) {
  const mun = useMunicipio();
  return (
    <footer className="mt-16 text-center">
      <p className="mb-10 text-right">{mun.nome} - {mun.uf}, {data}.</p>
      <div className="mx-auto w-72 border-t border-black pt-1">
        <p className="font-semibold">{nome}</p>
        <p className="text-[12px]">{[cbo && `CBO ${cbo}`, cns && `CNS ${cns}`].filter(Boolean).join(" · ")}</p>
      </div>
    </footer>
  );
}
