import Link from "next/link";
import type { ReactNode } from "react";
import { eq } from "drizzle-orm";
import { sair, trocarUnidade } from "@/app/login/actions";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

type Item = { href: string; rotulo: string; so?: "usuario:gerir" };
type Grupo = { rotulo: string; secoes: { titulo?: string; itens: Item[] }[] };
/** Menu na mesma ordem e agrupamento do SIGSS: Atendimento, Cadastros, Relatórios, Sistema. */
const menu: Grupo[] = [
  { rotulo: "Atendimento", secoes: [
    { titulo: "Agendamentos", itens: [{ href: "/agenda", rotulo: "Atendimento Consulta" }, { href: "/fila", rotulo: "Fila" }] },
    { titulo: "Hospitalar", itens: [{ href: "/internacao", rotulo: "Internação" }, { href: "/cirurgia", rotulo: "Cirurgia eletiva" }, { href: "/uti", rotulo: "UTI" }] },
    { titulo: "Laboratório", itens: [{ href: "/laboratorio", rotulo: "Resultado de Exames" }] },
    { titulo: "Movimentação Estoque", itens: [{ href: "/estoque", rotulo: "Estoque e farmácia" }] },
    { titulo: "Pré-Natal", itens: [{ href: "/prenatal", rotulo: "Pré-Natal" }] },
    { titulo: "ACS", itens: [{ href: "/acs", rotulo: "Registro de Atividades" }] },
    { titulo: "Regulação", itens: [{ href: "/regulacao", rotulo: "Controle de Solicitações" }, { href: "/transporte", rotulo: "Veículos e viagens" }] },
    { titulo: "Vigilância em Saúde", itens: [{ href: "/vigilancia", rotulo: "Vigilância" }] },
    { titulo: "Faturamento", itens: [{ href: "/faturamento", rotulo: "Faturamento" }] },
  ] },
  { rotulo: "Cadastros", secoes: [{ itens: [{ href: "/pacientes", rotulo: "Pacientes" }, { href: "/territorio", rotulo: "Imóveis e Domicílios" }, { href: "/convenios", rotulo: "Convênios" }, { href: "/usuarios", rotulo: "Profissionais", so: "usuario:gerir" }] }] },
  { rotulo: "Relatórios", secoes: [{ itens: [{ href: "/relatorios", rotulo: "Consultas, exames e controlados" }] }] },
  { rotulo: "Sistema", secoes: [{ itens: [{ href: "/integracoes", rotulo: "Integrações" }] }] },
];
const linkMenu = "block rounded-lg px-3 py-1.5 text-[14px] text-ink hover:bg-black/5";

export async function Shell({ titulo, children }: { titulo: string; children: ReactNode }) {
  const s = await lerSessao();
  const [est] = s ? await db.select({ nome: estabelecimento.nome }).from(estabelecimento).where(eq(estabelecimento.id, s.estabelecimentoId)) : [];
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-hairline bg-white/70 backdrop-blur-xl">
        <nav aria-label="Principal" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-0.5 px-4 py-2 [&>*]:whitespace-nowrap">
          <span className="mr-3 text-[15px] font-semibold">Saúde Chapadão</span>
          <Link href="/" className="rounded-full px-3 py-1.5 text-[14px] text-muted transition-colors hover:bg-black/5 hover:text-ink">Início</Link>
          {menu.map((g) => {
            const secoes = g.secoes.map((x) => ({ ...x, itens: x.itens.filter((i) => !i.so || (s && pode(s.perfil, i.so))) })).filter((x) => x.itens.length);
            if (!secoes.length) return null;
            return (
              <div key={g.rotulo} className="group relative">
                <button type="button" aria-haspopup="true" className="rounded-full px-3 py-1.5 text-[14px] text-muted transition-colors hover:bg-black/5 hover:text-ink group-focus-within:bg-black/5 group-focus-within:text-ink">{g.rotulo} ▾</button>
                <div className="absolute left-0 top-full z-20 hidden min-w-56 rounded-2xl border border-hairline bg-white p-2 shadow-lg group-focus-within:block group-hover:block">
                  {secoes.map((x, n) => (
                    <div key={n} className={n ? "mt-1 border-t border-hairline pt-1" : ""}>
                      {x.titulo && x.titulo !== x.itens[0].rotulo && <p className="px-3 pt-1 text-[12px] font-medium uppercase tracking-wide text-muted">{x.titulo}</p>}
                      {x.itens.map((i) => <Link key={i.href} href={i.href} className={linkMenu}>{i.rotulo}</Link>)}
                    </div>))}
                </div>
              </div>);
          })}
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

