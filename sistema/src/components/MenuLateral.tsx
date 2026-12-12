"use client";
import Link from "next/link";
import { useState } from "react";

type Secao = { titulo?: string; itens: { href: string; rotulo: string }[] };
export type GrupoMenu = { rotulo: string; icone: string; secoes: Secao[] };

/** Menu lateral como o do SIGSS: campo de pesquisa e grupos Atendimento, Cadastros, Relatórios e Sistema que abrem e fecham. */
export function MenuLateral({ grupos }: { grupos: GrupoMenu[] }) {
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>("Atendimento");
  const q = busca.trim().toLowerCase();
  return (
    <nav aria-label="Menu" className="text-[13px]">
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite para pesquisar..." aria-label="Pesquisar no menu" className="mb-2 w-full border border-[#8aa3bb] bg-white px-1.5 py-1 text-[12px]" />
      {grupos.map((g) => {
        const secoes = g.secoes.map((x) => ({ ...x, itens: q ? x.itens.filter((i) => `${i.rotulo} ${x.titulo ?? ""}`.toLowerCase().includes(q)) : x.itens })).filter((x) => x.itens.length);
        if (!secoes.length) return null;
        const abre = q ? true : aberto === g.rotulo;
        return (
          <div key={g.rotulo} className="mb-1">
            <button type="button" aria-expanded={abre} onClick={() => setAberto(abre ? null : g.rotulo)} className={`flex w-full items-center gap-2 px-2 py-2 text-left text-[14px] ${abre ? "bg-white font-semibold" : "hover:bg-white/70"}`}>
              <span aria-hidden className="text-[18px] text-accent">{g.icone}</span>{g.rotulo}
            </button>
            {abre && secoes.map((x, n) => (
              <div key={n}>
                {x.titulo && x.titulo !== x.itens[0].rotulo && <p className="border-b border-hairline px-3 pb-0.5 pt-2 text-[12px] font-semibold text-[#3f5f80]">{x.titulo}</p>}
                {x.itens.map((i) => <Link key={i.href} href={i.href} className="flex items-center gap-2 py-1 pl-6 pr-2 hover:bg-white hover:text-accent"><span aria-hidden className="inline-block h-2 w-3 rounded-[1px] bg-accent" />{i.rotulo}</Link>)}
              </div>))}
          </div>);
      })}
    </nav>
  );
}
