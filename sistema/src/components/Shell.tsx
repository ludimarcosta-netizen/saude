import Link from "next/link";
import type { ReactNode } from "react";
import { sair } from "@/app/login/actions";
import { lerSessao } from "@/server/sessao";

const itens = [
  { href: "/", rotulo: "Início" },
  { href: "/pacientes", rotulo: "Pacientes" },
  { href: "/agenda", rotulo: "Agenda" },
  { href: "/estoque", rotulo: "Estoque" },
  { href: "/internacao", rotulo: "Internação" },
  { href: "/fila", rotulo: "Fila" },
  { href: "/regulacao", rotulo: "Regulação" },
  { href: "/cirurgia", rotulo: "Cirurgia" },
  { href: "/uti", rotulo: "UTI" },
  { href: "/laboratorio", rotulo: "Laboratório" },
  { href: "/vigilancia", rotulo: "Vigilância" },
  { href: "/faturamento", rotulo: "Faturamento" },
  { href: "/integracoes", rotulo: "Integrações MS" },
];

export async function Shell({ titulo, children }: { titulo: string; children: ReactNode }) {
  const s = await lerSessao();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-hairline bg-white/70 backdrop-blur-xl">
        <nav aria-label="Principal" className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
          <span className="mr-3 text-[15px] font-semibold">Saúde Chapadão</span>
          {itens.map((i) => (
            <Link key={i.href} href={i.href} className="rounded-full px-3 py-1.5 text-[14px] text-muted transition-colors hover:bg-black/5 hover:text-ink">
              {i.rotulo}
            </Link>
          ))}
          {s && (
            <form action={sair} className="ml-auto flex items-center gap-3 text-[13px] text-muted">
              <span>{s.nome} · {s.perfil}</span>
              <button className="rounded-full px-3 py-1.5 hover:bg-black/5">Sair</button>
            </form>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">
        <h1 className="mb-6 text-[34px] font-semibold leading-tight tracking-tight">{titulo}</h1>
        {children}
      </main>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,.04)] ${className}`}>{children}</section>;
}
