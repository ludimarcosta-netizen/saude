"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { FormAdmissao, FormAlta, FormLeito, FormResponsavel, FormTransferencia, type OpLeito } from "./Formularios";

export interface LeitoMapaUI {
  leitoId: string;
  codigo: string;
  setor: string;
  ocupado: boolean;
  internacaoId: string | null;
  paciente: string | null;
}

export function InternacaoWorkspace({
  setores,
  gerir,
  livres,
  internados,
  medicos,
}: {
  setores: [string, LeitoMapaUI[]][];
  gerir: boolean;
  livres: OpLeito[];
  internados: OpLeito[];
  medicos: OpLeito[];
}) {
  const [leitoSelecionado, setLeitoSelecionado] = useState<string>(livres[0]?.id ?? "");

  function escolherLeitoLivre(leitoId: string) {
    setLeitoSelecionado(leitoId);
    const el = document.getElementById("admitir-panel") as HTMLDetailsElement | null;
    if (el) {
      el.open = true;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="space-y-5">
      {setores.length === 0 ? (
        <Card>
          <EmptyState titulo="Nenhum leito cadastrado neste estabelecimento" />
        </Card>
      ) : (
        setores.map(([setor, leitos]) => (
          <Card key={setor}>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">{setor}</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {leitos.map((l) => (
                <li key={l.leitoId}>
                  {l.internacaoId ? (
                    <Link
                      href={`/internacao/${l.internacaoId}`}
                      className="block rounded-xl border border-sky-200 bg-accent-soft/50 px-4 py-3 text-[13px] transition hover:border-accent"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-ink">{l.codigo}</span>
                        <Badge variant="accent">Ocupado</Badge>
                      </div>
                      <span className="mt-1 block truncate font-medium text-ink-secondary">{l.paciente}</span>
                    </Link>
                  ) : gerir ? (
                    <button
                      type="button"
                      onClick={() => escolherLeitoLivre(l.leitoId)}
                      className={`block w-full rounded-xl border px-4 py-3 text-left text-[13px] transition ${
                        leitoSelecionado === l.leitoId
                          ? "border-accent bg-accent-soft/30"
                          : "border-hairline bg-surface-soft/50 hover:border-accent/60 hover:bg-card"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-ink">{l.codigo}</span>
                        <Badge variant="ok">Livre</Badge>
                      </div>
                      <span className="mt-1 block text-[12px] text-muted">Clique para internar neste leito</span>
                    </button>
                  ) : (
                    <div className="rounded-xl border border-hairline bg-surface-soft/50 px-4 py-3 text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-ink">{l.codigo}</span>
                        <Badge variant="ok">Livre</Badge>
                      </div>
                      <span className="mt-1 block text-[12px] text-muted">Disponível</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))
      )}

      {gerir && (
        <div className="space-y-4">
          <details id="admitir-panel" open={livres.length > 0} className="group rounded-xl border border-hairline bg-card shadow-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-[14px] font-semibold text-ink hover:bg-surface-soft/50 [&::-webkit-details-marker]:hidden">
              <span>Internar paciente</span>
              <span aria-hidden className="text-[16px] text-muted transition group-open:rotate-90">›</span>
            </summary>
            <div className="border-t border-hairline p-5">
              <FormAdmissao livres={livres} leitoValor={leitoSelecionado} aoMudarLeito={setLeitoSelecionado} />
            </div>
          </details>

          <details className="group rounded-xl border border-hairline bg-card shadow-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-[14px] font-semibold text-ink hover:bg-surface-soft/50 [&::-webkit-details-marker]:hidden">
              <span>Transferir de leito / responsável / dar alta / cadastrar leito</span>
              <span aria-hidden className="text-[16px] text-muted transition group-open:rotate-90">›</span>
            </summary>
            <div className="space-y-6 border-t border-hairline p-5">
              <section><h3 className="mb-3 text-[14px] font-semibold text-ink">Transferir de leito</h3><FormTransferencia internados={internados} livres={livres} /></section>
              <section><h3 className="mb-3 text-[14px] font-semibold text-ink">Transferir profissional responsável</h3><FormResponsavel internados={internados} medicos={medicos} /></section>
              <section><h3 className="mb-3 text-[14px] font-semibold text-ink">Alta hospitalar</h3><FormAlta internados={internados} /></section>
              <section><h3 className="mb-3 text-[14px] font-semibold text-ink">Cadastrar novo leito</h3><FormLeito /></section>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
