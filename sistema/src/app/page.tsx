import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { exigirSessao } from "@/server/auth";
const atalhos = [["Agenda", "/agenda", "Horários e marcação de consultas"], ["Pacientes", "/pacientes", "Cadastro e busca fonética"], ["Integrações MS", "/integracoes", "Estado de RNDS, e-SUS, SIGTAP…"]];
export default async function Home() {
  await exigirSessao();
  return (
    <Shell titulo="Início">
      <div className="grid gap-4 sm:grid-cols-2">
        {atalhos.map(([t, h, d]) => (
          <Link key={h} href={h}><Card className="transition-transform hover:scale-[1.01]">
            <div className="text-[21px] font-semibold">{t}</div><div className="text-muted">{d}</div></Card></Link>))}
      </div>
      <p className="mt-8 text-[13px] text-muted">Versão 0.1.0 · dados de demonstração sintéticos</p>
    </Shell>
  );
}
