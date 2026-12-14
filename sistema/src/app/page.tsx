import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { btnPrimary } from "@/components/ui/primitives";
import { exigirSessao } from "@/server/auth";
import { resumoInicio } from "@/server/painel-inicio";
import { pode, type Permissao } from "@/server/rbac";

type CardAtalho = { titulo: string; href: string; desc: string; perms: Permissao[] };
const grupos: { titulo: string; itens: CardAtalho[] }[] = [
  {
    titulo: "Atenção básica e recepção",
    itens: [
      { titulo: "Pacientes", href: "/pacientes", desc: "Cadastro, busca fonética e prontuário", perms: ["cidadao:ler"] },
      { titulo: "Recepção", href: "/recepcao", desc: "Solicitações de serviço e chamadas", perms: ["agenda:ler", "fila:ver"] },
      { titulo: "Agenda", href: "/agenda", desc: "Horários, encaixes e consulta integrada", perms: ["agenda:ler"] },
      { titulo: "Triagem", href: "/triagem", desc: "Acolhimento, sinais vitais e Manchester", perms: ["prontuario:ler", "cidadao:escrever"] },
      { titulo: "Fila e Painéis", href: "/fila", desc: "Emissão e chamada de senhas", perms: ["fila:ver"] },
      { titulo: "Pré-Natal", href: "/prenatal", desc: "Acompanhamento de gestantes", perms: ["prontuario:ler"] },
      { titulo: "Território", href: "/territorio", desc: "Domicílios, famílias e ACS", perms: ["cidadao:ler"] },
      { titulo: "Vigilância", href: "/vigilancia", desc: "Notificações SINAN e VISA", perms: ["vigilancia:ler"] },
    ],
  },
  {
    titulo: "Hospitalar e regulação",
    itens: [
      { titulo: "Internação", href: "/internacao", desc: "Mapa de leitos, evoluções e altas", perms: ["internacao:ler"] },
      { titulo: "Fila de Internação", href: "/fila-internacao", desc: "Solicitações de leito hospitalar", perms: ["internacao:ler"] },
      { titulo: "Regulação", href: "/regulacao", desc: "Solicitações e encaminhamentos", perms: ["regulacao:ler"] },
      { titulo: "Lista de Espera", href: "/lista-espera", desc: "Priorização por especialidade", perms: ["regulacao:ler", "agenda:ler"] },
    ],
  },
  {
    titulo: "Apoio diagnóstico e gestão",
    itens: [
      { titulo: "Laboratório", href: "/laboratorio", desc: "Coleta, laudos e entrega de exames", perms: ["lab:ler"] },
      { titulo: "Estoque e Farmácia", href: "/estoque", desc: "Lotes FEFO, validades e dispensação", perms: ["estoque:ler"] },
      { titulo: "Faturamento SUS", href: "/faturamento", desc: "BPA-C/I, e-SUS LEDI e AIH", perms: ["faturamento:gerar"] },
      { titulo: "Integrações MS", href: "/integracoes", desc: "RNDS, e-SUS, BNAFAR, SIGTAP", perms: ["integracao:ver", "usuario:gerir"] },
    ],
  },
];

export default async function Home() {
  const s = await exigirSessao();
  const r = await resumoInicio(s.estabelecimentoId);

  const kpis: { rotulo: string; valor: number; href: string; permitido: boolean; alerta?: boolean }[] = [
    { rotulo: "Agendados hoje", valor: r.agendadosHoje, href: "/agenda", permitido: pode(s.perfil, "agenda:ler") },
    { rotulo: "Internados", valor: r.internados, href: "/internacao", permitido: pode(s.perfil, "internacao:ler") },
    { rotulo: "Lotes a vencer (60d)", valor: r.lotesAVencer, href: "/estoque", permitido: pode(s.perfil, "estoque:ler"), alerta: r.lotesAVencer > 0 },
    { rotulo: "Cidadãos cadastrados", valor: r.cidadaos, href: "/pacientes", permitido: pode(s.perfil, "cidadao:ler") },
  ].filter((k) => k.permitido);

  return (
    <Shell titulo="Início" subtitulo={r.unidade}>
      {pode(s.perfil, "cidadao:ler") && (
        <Card className="mb-6">
          <form action="/pacientes" className="flex flex-wrap items-center gap-3" role="search">
            <label htmlFor="busca-rapida-pac" className="sr-only">
              Buscar paciente
            </label>
            <input
              id="busca-rapida-pac"
              name="q"
              placeholder="Busca rápida de paciente: nome completo, CPF ou CNS…"
              className="min-w-60 flex-1 rounded-lg border border-hairline bg-surface-soft/50 px-3.5 py-2 text-[14px] text-ink placeholder:text-muted focus:border-accent focus:bg-card focus:outline-none"
            />
            <button className={btnPrimary}>Buscar paciente</button>
          </form>
        </Card>
      )}

      {kpis.length > 0 && (
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <Link key={k.rotulo} href={k.href} className="group">
              <Card className="h-full transition group-hover:border-accent">
                <div className={`font-mono text-[28px] font-semibold tabular-nums ${k.alerta ? "text-warn" : "text-ink"}`}>
                  {k.valor.toLocaleString("pt-BR")}
                </div>
                <div className="mt-1 text-[13px] font-medium text-muted">{k.rotulo}</div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <div className="space-y-8">
        {grupos.map((g) => {
          const visiveis = g.itens.filter((i) => i.perms.some((p) => pode(s.perfil, p)));
          if (visiveis.length === 0) return null;
          return (
            <section key={g.titulo}>
              <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-muted">{g.titulo}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {visiveis.map((i) => (
                  <Link key={i.href} href={i.href} className="group">
                    <Card className="h-full transition group-hover:border-accent group-hover:bg-accent-soft/20">
                      <div className="text-[15px] font-semibold text-ink group-hover:text-accent-hover">{i.titulo}</div>
                      <div className="mt-1 text-[13px] text-muted">{i.desc}</div>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </Shell>
  );
}
