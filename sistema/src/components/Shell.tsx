import { AutocompletarDiagnostico } from "./AutocompletarDiagnostico";
import Link from "next/link";
import type { ReactNode } from "react";
import { eq } from "drizzle-orm";
import { sair, trocarUnidade } from "@/app/login/actions";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { obterConfigMunicipio } from "@/server/municipio";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";
import { MenuLateral, type GrupoMenu } from "./MenuLateral";

type Item = { href: string; rotulo: string; so?: "usuario:gerir" | "cidadao:excluir" };
type Grupo = { rotulo: string; secoes: { titulo?: string; itens: Item[] }[] };
/** Menu na mesma ordem e agrupamento do SIGSS: Atendimento, Cadastros, Relatórios, Sistema. */
const menu: Grupo[] = [
  { rotulo: "Atendimento", secoes: [
    { titulo: "Recepção", itens: [{ href: "/recepcao", rotulo: "Recepção" }, { href: "/recepcao/filas", rotulo: "Cadastro de Fila", so: "usuario:gerir" }, { href: "/painel-recepcao", rotulo: "Painel de Chamado Fila" }] },
    { titulo: "Agendamentos", itens: [{ href: "/agenda", rotulo: "Atendimento Consulta" }, { href: "/agenda/vagas", rotulo: "Agenda Integrada" }, { href: "/agenda/cotas", rotulo: "Cotas de agenda" }, { href: "/locais", rotulo: "Locais de chamada" }, { href: "/triagem", rotulo: "Acolhimento/Triagem" }, { href: "/lista-espera", rotulo: "Lista de Espera" }, { href: "/integrada", rotulo: "Consulta Integrada" }, { href: "/fila", rotulo: "Fila" }] },
    { titulo: "Hospitalar", itens: [{ href: "/fila-internacao", rotulo: "Fila de Internação" }, { href: "/internacao", rotulo: "Internação" }, { href: "/cirurgia", rotulo: "Cirurgia eletiva" }, { href: "/uti", rotulo: "UTI" }] },
    { titulo: "Laboratório", itens: [{ href: "/laboratorio", rotulo: "Resultado de Exames" }] },
    { titulo: "Movimentação Estoque", itens: [{ href: "/estoque", rotulo: "Estoque e farmácia" }, { href: "/estoque/balanco", rotulo: "Balanço de estoque" }] },
    { titulo: "Pré-Natal", itens: [{ href: "/prenatal", rotulo: "Pré-Natal" }] },
    { titulo: "ACS", itens: [{ href: "/acs", rotulo: "Registro de Atividades" }, { href: "/atividades-coletivas", rotulo: "Procedimentos Coletivos" }] },
    { titulo: "Regulação", itens: [{ href: "/regulacao", rotulo: "Controle de Solicitações" }, { href: "/transporte", rotulo: "Veículos e viagens" }] },
    { titulo: "Vigilância em Saúde", itens: [{ href: "/vigilancia", rotulo: "Vigilância" }, { href: "/vigilancia/sanitaria", rotulo: "Vigilância Sanitária" }] },
    { titulo: "Faturamento", itens: [{ href: "/faturamento", rotulo: "Faturamento" }] },
  ] },
  { rotulo: "Cadastros", secoes: [{ itens: [{ href: "/pacientes", rotulo: "Pacientes" }, { href: "/territorio", rotulo: "Imóveis e Domicílios" }, { href: "/convenios", rotulo: "Convênios" }, { href: "/usuarios", rotulo: "Profissionais", so: "usuario:gerir" }, { href: "/pacientes/unificar", rotulo: "Unificação de código", so: "cidadao:excluir" }] }] },
  { rotulo: "Relatórios", secoes: [{ itens: [{ href: "/relatorios", rotulo: "Consultas, exames e controlados" }] }] },
  { rotulo: "Sistema", secoes: [{ itens: [{ href: "/integracoes", rotulo: "Integrações" }] }] },
];
const ICONES: Record<string, string> = { Atendimento: "⚕", Cadastros: "✚", Relatórios: "▤", Sistema: "▣" };

export async function Shell({ titulo, children }: { titulo: string; children: ReactNode }) {
  const s = await lerSessao();
  const [cfg, estRow] = await Promise.all([
    obterConfigMunicipio(db),
    s ? db.select({ nome: estabelecimento.nome }).from(estabelecimento).where(eq(estabelecimento.id, s.estabelecimentoId)) : Promise.resolve([]),
  ]);
  const [est] = estRow;
  const grupos: GrupoMenu[] = menu.map((g) => ({ rotulo: g.rotulo, icone: ICONES[g.rotulo] ?? "•", secoes: g.secoes.map((x) => ({ ...x, itens: x.itens.filter((i) => !i.so || (s && pode(s.perfil, i.so))) })).filter((x) => x.itens.length) })).filter((g) => g.secoes.length);
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-10 flex h-10 items-center gap-3 bg-accent px-3 text-[12px] text-white shadow">
        <Link href="/" className="text-[16px] font-bold tracking-wide">{cfg.nome === "Município" ? "Saúde Municipal" : `Saúde ${cfg.nome}`}</Link>
        <span className="hidden text-white/80 sm:inline">{cfg.orgaoSaude}</span>
        {s && (
          <div className="ml-auto flex items-center gap-3 text-right leading-tight">
            <span className="hidden sm:block"><span className="block">{s.nome} · {s.perfil}</span><span className="block text-white/80">{est?.nome ?? "Unidade"}</span></span>
            <form action={trocarUnidade}><button title="Trocar unidade ou perfil" className="rounded px-2 py-1 hover:bg-white/15">Trocar unidade ⇄</button></form>
            <Link href="/" title="Início" className="rounded px-2 py-1 hover:bg-white/15">Início</Link>
            <form action={sair}><button title="Sair" className="rounded px-2 py-1 hover:bg-white/15">Sair ⏻</button></form>
          </div>
        )}
      </header>
      <div className="lg:flex">
        <aside className="border-r border-hairline bg-[#e4e9ee] p-2 lg:min-h-[calc(100dvh-2.5rem)] lg:w-60 lg:shrink-0">
          <details className="lg:hidden"><summary className="cursor-pointer py-1 text-[14px] font-semibold">Menu</summary><MenuLateral grupos={grupos} /></details>
          <div className="hidden lg:block"><MenuLateral grupos={grupos} /></div>
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-16 pt-3">
          <div className="mx-auto max-w-[1100px]">
            <div className="janela mb-3"><div className="janela-titulo">{titulo}</div></div>
            {children}
            <AutocompletarDiagnostico />
          </div>
        </main>
      </div>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`janela p-3 ${className}`}>{children}</section>;
}

/** Cartão recolhível para formulários de lançamento: a página fica curta e cada ação abre quando é preciso. */
export function Acao({ titulo, children, aberto = false, className = "mb-6", id }: { titulo: string; children: ReactNode; aberto?: boolean; className?: string; id?: string }) {
  return (
    <details id={id} open={aberto} className={`group janela p-3 ${className}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-bold text-[#2f5b87] [&::-webkit-details-marker]:hidden">
        {titulo}<span aria-hidden className="text-[15px] font-normal text-muted transition group-open:rotate-90">›</span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

