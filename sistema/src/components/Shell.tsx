import { eq } from "drizzle-orm";
import Link from "next/link";
import type { ReactNode } from "react";
import { sair, trocarUnidade } from "@/app/login/actions";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { obterConfigMunicipio } from "@/server/municipio";
import { pode, type Permissao } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";
import { AutocompletarDiagnostico } from "./AutocompletarDiagnostico";
import { MenuLateral, type GrupoMenu } from "./MenuLateral";

type Item = { href: string; rotulo: string; perms?: Permissao[] };
type Grupo = { rotulo: string; secoes: { titulo?: string; itens: Item[] }[]; recolhido?: boolean };

const menu: Grupo[] = [
  {
    rotulo: "Atendimento",
    secoes: [
      {
        titulo: "Recepção",
        itens: [
          { href: "/recepcao", rotulo: "Recepção", perms: ["agenda:ler", "fila:ver"] },
          { href: "/recepcao/filas", rotulo: "Cadastro de Fila", perms: ["usuario:gerir"] },
          { href: "/painel-recepcao", rotulo: "Painel Recepção", perms: ["fila:ver", "agenda:ler"] },
        ],
      },
      {
        titulo: "Agendamento e Triagem",
        itens: [
          { href: "/agenda", rotulo: "Atendimento Consulta", perms: ["agenda:ler"] },
          { href: "/agenda/vagas", rotulo: "Agenda Integrada", perms: ["agenda:ler"] },
          { href: "/agenda/cotas", rotulo: "Cotas de Agenda", perms: ["agenda:ler"] },
          { href: "/triagem", rotulo: "Acolhimento / Triagem", perms: ["prontuario:ler", "cidadao:escrever"] },
          { href: "/painel-triagem", rotulo: "Painel Triagem", perms: ["fila:ver", "prontuario:ler"] },
          { href: "/integrada", rotulo: "Consulta Integrada", perms: ["prontuario:ler", "agenda:ler"] },
          { href: "/fila", rotulo: "Fila de Atendimento", perms: ["fila:ver"] },
          { href: "/painel", rotulo: "Painel de Chamada", perms: ["fila:ver"] },
          { href: "/locais", rotulo: "Locais de Chamada", perms: ["fila:chamar", "usuario:gerir"] },
          { href: "/lista-espera", rotulo: "Lista de Espera", perms: ["regulacao:ler", "agenda:ler"] },
        ],
      },
      {
        titulo: "Hospitalar",
        itens: [
          { href: "/pronto-atendimento", rotulo: "Sala de Medicação / P.A.", perms: ["prontuario:ler", "dose:administrar"] },
          { href: "/internacao", rotulo: "Internação e Leitos", perms: ["internacao:ler"] },
          { href: "/fila-internacao", rotulo: "Fila de Internação", perms: ["internacao:ler"] },
        ],
      },
      {
        titulo: "Diagnóstico e Farmácia",
        itens: [
          { href: "/laboratorio", rotulo: "Laboratório e Exames", perms: ["lab:ler"] },
          { href: "/estoque", rotulo: "Estoque e Farmácia", perms: ["estoque:ler"] },
          { href: "/estoque/pedidos", rotulo: "Pedidos de Distribuição", perms: ["estoque:ler"] },
          { href: "/estoque/balanco", rotulo: "Balanço de Estoque", perms: ["estoque:ler"] },
        ],
      },
      {
        titulo: "Programas e Território",
        itens: [
          { href: "/prenatal", rotulo: "Pré-Natal", perms: ["prontuario:ler"] },
          { href: "/acs", rotulo: "Registro ACS", perms: ["cidadao:ler"] },
          { href: "/atividades-coletivas", rotulo: "Atividades Coletivas", perms: ["cidadao:ler"] },
        ],
      },
      {
        titulo: "Regulação e Vigilância",
        itens: [
          { href: "/regulacao", rotulo: "Regulação de Solicitações", perms: ["regulacao:ler"] },
          { href: "/vigilancia", rotulo: "Vigilância Epidemiológica", perms: ["vigilancia:ler"] },
          { href: "/vigilancia/sanitaria", rotulo: "Vigilância Sanitária", perms: ["vigilancia:ler"] },
        ],
      },
      {
        titulo: "Faturamento SUS",
        itens: [{ href: "/faturamento", rotulo: "BPA, e-SUS e AIH", perms: ["faturamento:gerar"] }],
      },
    ],
  },
  {
    rotulo: "Cadastros",
    secoes: [
      {
        itens: [
          { href: "/pacientes", rotulo: "Pacientes", perms: ["cidadao:ler"] },
          { href: "/territorio", rotulo: "Imóveis e Domicílios", perms: ["cidadao:ler"] },
          { href: "/usuarios", rotulo: "Profissionais", perms: ["usuario:gerir"] },
          { href: "/pacientes/unificar", rotulo: "Unificação de Cadastros", perms: ["cidadao:excluir"] },
        ],
      },
    ],
  },
  {
    rotulo: "Relatórios",
    secoes: [
      {
        itens: [
          {
            href: "/relatorios",
            rotulo: "Painel de Relatórios",
            perms: ["prontuario:ler", "agenda:ler", "estoque:ler", "faturamento:gerar"],
          },
          { href: "/relatorios/consultas", rotulo: "Consultas Agendadas", perms: ["agenda:ler"] },
          { href: "/triagem/relatorio", rotulo: "Relatório de Triagem", perms: ["prontuario:ler"] },
        ],
      },
    ],
  },
  {
    rotulo: "Sistema",
    secoes: [
      {
        itens: [
          { href: "/integracoes", rotulo: "Integrações MS", perms: ["integracao:ver", "usuario:gerir"] },
          { href: "/configuracoes", rotulo: "Configurações do Município", perms: ["usuario:gerir"] },
        ],
      },
    ],
  },
  {
    rotulo: "Outros módulos",
    recolhido: true,
    secoes: [
      {
        titulo: "Módulos complementares",
        itens: [
          { href: "/cirurgia", rotulo: "Cirurgia Eletiva", perms: ["cirurgia:ler"] },
          { href: "/uti", rotulo: "UTI", perms: ["uti:escore", "internacao:ler"] },
          { href: "/transporte", rotulo: "Transporte / TFD", perms: ["regulacao:ler", "usuario:gerir"] },
          { href: "/convenios", rotulo: "Convênios", perms: ["usuario:gerir", "faturamento:gerar"] },
        ],
      },
    ],
  },
];

const ICONES: Record<string, string> = {
  Atendimento: "✚",
  Cadastros: "▤",
  Relatórios: "▥",
  Sistema: "⚙",
  "Outros módulos": "⋯",
};

export async function Shell({
  titulo,
  subtitulo,
  acoes,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  acoes?: ReactNode;
  children: ReactNode;
}) {
  const s = await lerSessao();
  const [cfg, estRow] = await Promise.all([
    obterConfigMunicipio(db),
    s
      ? db.select({ nome: estabelecimento.nome }).from(estabelecimento).where(eq(estabelecimento.id, s.estabelecimentoId))
      : Promise.resolve([]),
  ]);
  const [est] = estRow;

  const permite = (item: Item) => {
    if (!item.perms || item.perms.length === 0) return true;
    if (!s) return false;
    return item.perms.some((p) => pode(s.perfil, p));
  };

  const grupos: GrupoMenu[] = menu
    .map((g) => ({
      rotulo: g.rotulo,
      icone: ICONES[g.rotulo] ?? "•",
      recolhido: g.recolhido,
      secoes: g.secoes
        .map((x) => ({ ...x, itens: x.itens.filter(permite) }))
        .filter((x) => x.itens.length > 0),
    }))
    .filter((g) => g.secoes.length > 0);

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-hairline bg-card px-4 lg:px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-[15px] font-bold text-white">
            +
          </span>
          <span className="text-[15px]">
            {cfg.nome === "Município" ? "Saúde Municipal" : `Saúde ${cfg.nome}`}
          </span>
        </Link>
        <span className="hidden text-[12px] text-muted md:inline">{cfg.orgaoSaude}</span>
        {s && (
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="rounded-full border border-hairline bg-surface-soft px-2.5 py-1 text-[12px] font-medium text-ink-secondary">
                {est?.nome ?? "Unidade"}
              </span>
              <span className="text-[12px] text-muted">
                <b className="font-medium text-ink">{s.nome.split(" ")[0]}</b> · {s.perfil}
              </span>
            </div>
            <form action={trocarUnidade}>
              <button
                title="Trocar unidade ou perfil"
                className="rounded-lg border border-hairline bg-card px-2.5 py-1.5 text-[12px] font-medium text-ink-secondary transition hover:bg-surface-soft"
              >
                Trocar unidade
              </button>
            </form>
            <form action={sair}>
              <button
                title="Sair"
                className="rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-muted transition hover:bg-red-50 hover:text-bad"
              >
                Sair
              </button>
            </form>
          </div>
        )}
      </header>
      <div className="lg:flex">
        <aside className="border-b border-hairline bg-card p-3 lg:min-h-[calc(100dvh-3.5rem)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:p-4">
          <details className="lg:hidden">
            <summary className="cursor-pointer rounded-lg bg-surface-soft px-3 py-2 text-[13px] font-semibold text-ink">
              Menu de navegação
            </summary>
            <div className="mt-2">
              <MenuLateral grupos={grupos} />
            </div>
          </details>
          <div className="hidden lg:block">
            <MenuLateral grupos={grupos} />
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <h1 className="text-[22px] font-semibold tracking-tight text-ink">{titulo}</h1>
                {subtitulo && <p className="mt-0.5 text-[13px] text-muted">{subtitulo}</p>}
              </div>
              {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
            </div>
            {children}
            <AutocompletarDiagnostico />
          </div>
        </main>
      </div>
    </div>
  );
}

export { Card } from "./ui/primitives";

/** Cartão recolhível para formulários de lançamento: mantém a tela objetiva e abre o formulário sob demanda. */
export function Acao({
  titulo,
  children,
  aberto = false,
  className = "mb-5",
  id,
}: {
  titulo: string;
  children: ReactNode;
  aberto?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <details id={id} open={aberto} className={`group rounded-xl border border-hairline bg-card shadow-xs ${className}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-[14px] font-semibold text-ink transition hover:bg-surface-soft/50 [&::-webkit-details-marker]:hidden">
        <span>{titulo}</span>
        <span aria-hidden className="text-[16px] font-normal text-muted transition group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="border-t border-hairline p-5">{children}</div>
    </details>
  );
}
