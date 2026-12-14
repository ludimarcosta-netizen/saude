"use client";
import { useEffect, useState, type ReactNode } from "react";

export interface AbaItem {
  id: string;
  rotulo: string;
  contagem?: number | null;
  conteudo: ReactNode;
}

export function Abas({
  abas,
  abaInicial,
  hashParaAba = {},
}: {
  abas: AbaItem[];
  abaInicial?: string;
  hashParaAba?: Record<string, string>;
}) {
  const validIds = new Set(abas.map((a) => a.id));
  const fallback = abas[0]?.id ?? "";
  const [ativa, setAtiva] = useState(abaInicial && validIds.has(abaInicial) ? abaInicial : fallback);

  useEffect(() => {
    const syncFromLocation = () => {
      const sp = new URLSearchParams(window.location.search);
      const qAba = sp.get("aba");
      const hash = window.location.hash.replace(/^#/, "");
      const mapped = hash ? hashParaAba[hash] : undefined;
      const target = (mapped && validIds.has(mapped) ? mapped : null) ?? (qAba && validIds.has(qAba) ? qAba : null);
      if (target) {
        setAtiva(target);
        if (hash) {
          requestAnimationFrame(() => {
            document.getElementById(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }
      }
    };
    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    return () => window.removeEventListener("hashchange", syncFromLocation);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function selecionar(id: string) {
    setAtiva(id);
    const url = new URL(window.location.href);
    url.searchParams.set("aba", id);
    url.hash = "";
    window.history.replaceState(null, "", url.toString());
  }

  const selecionada = abas.find((a) => a.id === ativa) ?? abas[0];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Seções"
        className="mb-5 flex gap-1 overflow-x-auto border-b border-hairline pb-px"
      >
        {abas.map((a) => {
          const on = a.id === selecionada?.id;
          return (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => selecionar(a.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition ${
                on
                  ? "border-accent text-accent"
                  : "border-transparent text-muted hover:border-hairline hover:text-ink"
              }`}
            >
              <span>{a.rotulo}</span>
              {typeof a.contagem === "number" && (
                <span className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${on ? "bg-accent-soft text-accent-hover" : "bg-surface-soft text-muted"}`}>
                  {a.contagem}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{selecionada?.conteudo}</div>
    </div>
  );
}
