import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { exigirSessao } from "@/server/auth";
import { resumoInicio } from "@/server/painel-inicio";

const grupos: { titulo: string; itens: [string, string, string][] }[] = [
  { titulo: "Atenção básica", itens: [["Pacientes", "/pacientes", "Cadastro e busca fonética"], ["Agenda", "/agenda", "Horários e marcação de consultas"], ["Fila", "/fila", "Senhas e chamada de pacientes"], ["Território", "/territorio", "Equipes, domicílios e famílias"], ["Vigilância", "/vigilancia", "Notificações e agravos"]] },
  { titulo: "Hospitalar", itens: [["Internação", "/internacao", "Leitos, internações e altas"], ["UTI", "/uti", "Leitos e acompanhamento intensivo"], ["Cirurgia", "/cirurgia", "Centro cirúrgico e agendamento"], ["Regulação", "/regulacao", "Solicitações e encaminhamentos"]] },
  { titulo: "Apoio e gestão", itens: [["Laboratório", "/laboratorio", "Exames e resultados"], ["Estoque", "/estoque", "Medicamentos, lotes e dispensação"], ["Faturamento", "/faturamento", "BPA, AIH e produção"], ["Integrações MS", "/integracoes", "RNDS, e-SUS, BNAFAR, SIGTAP"]] },
];

export default async function Home() {
  const s = await exigirSessao();
  const r = await resumoInicio(s.estabelecimentoId);
  const numeros: [string, number, string][] = [
    ["Agendados hoje", r.agendadosHoje, "/agenda"],
    ["Internados", r.internados, "/internacao"],
    ["Lotes a vencer (60 dias)", r.lotesAVencer, "/estoque"],
    ["Cidadãos cadastrados", r.cidadaos, "/pacientes"],
  ];
  return (
    <Shell titulo="Início">
      <p className="-mt-4 mb-6 text-muted">{r.unidade}</p>
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {numeros.map(([rotulo, n, href]) => (
          <Link key={rotulo} href={href}><Card className="transition-transform hover:scale-[1.01]">
            <div className="text-[30px] font-semibold tabular-nums">{n.toLocaleString("pt-BR")}</div>
            <div className="text-[13px] text-muted">{rotulo}</div></Card></Link>))}
      </div>
      {grupos.map((g) => (
        <section key={g.titulo} className="mb-8">
          <h2 className="mb-3 text-[13px] font-medium uppercase tracking-wide text-muted">{g.titulo}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {g.itens.map(([t, h, d]) => (
              <Link key={h} href={h}><Card className="h-full transition-transform hover:scale-[1.01]">
                <div className="text-[17px] font-semibold">{t}</div><div className="text-[13px] text-muted">{d}</div></Card></Link>))}
          </div>
        </section>))}
    </Shell>
  );
}
