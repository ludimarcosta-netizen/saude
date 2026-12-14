"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

type Secao = { titulo?: string; itens: { href: string; rotulo: string }[] };
export type GrupoMenu = { rotulo: string; icone: string; secoes: Secao[]; recolhido?: boolean };

export function MenuLateral({ grupos }: { grupos: GrupoMenu[] }) {
  const pathname = usePathname() || "/";
  const [busca, setBusca] = useState("");

  const grupoDaRota = useMemo(() => {
    for (const g of grupos) {
      for (const s of g.secoes) {
        if (s.itens.some((i) => pathname === i.href || (i.href !== "/" && pathname.startsWith(`${i.href}/`)))) {
          return g.rotulo;
        }
      }
    }
    return "Atendimento";
  }, [grupos, pathname]);

  const [aberto, setAberto] = useState<string | null>(grupoDaRota);
  const q = busca.trim().toLowerCase();

  return (
    <nav aria-label="Menu principal" className="space-y-1 text-[13px]">
      <div className="mb-3">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar módulo…"
          aria-label="Pesquisar no menu"
          className="w-full rounded-lg border border-hairline bg-surface-soft/70 px-3 py-1.5 text-[13px] text-ink placeholder:text-muted focus:border-accent focus:bg-card focus:outline-none"
        />
      </div>
      {grupos.map((g) => {
        const secoes = g.secoes
          .map((x) => ({
            ...x,
            itens: q
              ? x.itens.filter((i) => `${i.rotulo} ${x.titulo ?? ""}`.toLowerCase().includes(q))
              : x.itens,
          }))
          .filter((x) => x.itens.length > 0);
        if (!secoes.length) return null;
        const abre = q ? true : aberto === g.rotulo;
        return (
          <div key={g.rotulo} className="rounded-lg">
            <button
              type="button"
              aria-expanded={abre}
              onClick={() => setAberto(abre ? null : g.rotulo)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-semibold transition ${
                abre ? "bg-surface-soft text-ink" : "text-ink-secondary hover:bg-surface-soft/60"
              }`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden className="text-[15px] text-accent">
                  {g.icone}
                </span>
                {g.rotulo}
              </span>
              <span aria-hidden className={`text-[12px] text-muted transition ${abre ? "rotate-90" : ""}`}>
                ›
              </span>
            </button>
            {abre && (
              <div className="mt-1 space-y-2 pb-2 pl-2">
                {secoes.map((x, n) => (
                  <div key={n}>
                    {x.titulo && x.titulo !== x.itens[0]?.rotulo && (
                      <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                        {x.titulo}
                      </p>
                    )}
                    <ul className="space-y-0.5">
                      {x.itens.map((i) => {
                        const ativo = pathname === i.href || (i.href !== "/" && pathname.startsWith(`${i.href}/`));
                        return (
                          <li key={i.href}>
                            <Link
                              href={i.href}
                              className={`block rounded-md px-2.5 py-1.5 text-[13px] transition ${
                                ativo
                                  ? "bg-accent-soft font-medium text-accent-hover"
                                  : "text-ink-secondary hover:bg-surface-soft hover:text-ink"
                              }`}
                            >
                              {i.rotulo}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
