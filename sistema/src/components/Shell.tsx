import Link from "next/link";
import type { ReactNode } from "react";
import { eq } from "drizzle-orm";
import { sair, trocarUnidade } from "@/app/login/actions";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { pode } from "@/server/rbac";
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
  { href: "/territorio", rotulo: "Território" },
  { href: "/acs", rotulo: "ACS" },
  { href: "/prenatal", rotulo: "Pré-natal" },
  { href: "/vigilancia", rotulo: "Vigilância" },
  { href: "/faturamento", rotulo: "Faturamento" },
  { href: "/integracoes", rotulo: "Integrações" },
  { href: "/usuarios", rotulo: "Profissionais" },
];

export async function Shell({ titulo, children }: { titulo: string; children: ReactNode }) {
  const s = await lerSessao();
  const [est] = s ? await db.select({ nome: estabelecimento.nome }).from(estabelecimento).where(eq(estabelecimento.id, s.estabelecimentoId)) : [];
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-hairline bg-white/70 backdrop-blur-xl">
        <nav aria-label="Principal" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-0.5 px-4 py-2 [&>*]:whitespace-nowrap">
          <span className="mr-3 text-[15px] font-semibold">Saúde Chapadão</span>
          {itens.filter((i) => i.href !== "/usuarios" || (s && pode(s.perfil, "usuario:gerir"))).map((i) => (
            <Link key={i.href} href={i.href} className="rounded-full px-3 py-1.5 text-[14px] text-muted transition-colors hover:bg-black/5 hover:text-ink">
              {i.rotulo}
            </Link>
          ))}
          {s && (
            <div className="ml-auto flex items-center gap-1 text-[13px] text-muted">
              <form action={trocarUnidade}><button title="Trocar unidade ou perfil" className="rounded-full px-3 py-1.5 hover:bg-black/5">{est?.nome ?? "Unidade"} · {s.perfil} ⇄</button></form>
              <span>{s.nome}</span>
              <form action={sair}><button className="rounded-full px-3 py-1.5 hover:bg-black/5">Sair</button></form>
            </div>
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

/** Cartão recolhível para formulários de lançamento: a página fica curta e cada ação abre quando é preciso. */
export function Acao({ titulo, children, aberto = false, className = "mb-6" }: { titulo: string; children: ReactNode; aberto?: boolean; className?: string }) {
  return (
    <details open={aberto} className={`group rounded-card bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,.04)] ${className}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-[21px] font-semibold [&::-webkit-details-marker]:hidden">
        {titulo}<span aria-hidden className="text-[15px] font-normal text-muted transition group-open:rotate-90">›</span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

