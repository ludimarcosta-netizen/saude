import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { pode } from "@/server/rbac";
import { FormCidadao } from "./Formularios";

export default async function Pacientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await exigirSessao();
  const { q = "" } = await searchParams;
  const lista = await buscarCidadaos(db, comoAtor(s), q);
  return (
    <Shell titulo="Pacientes">
      <Card className="mb-6">
        <form role="search"><label className="sr-only" htmlFor="q">Buscar paciente</label>
          <input id="q" name="q" defaultValue={q} placeholder="Nome (busca fonética), CNS ou CPF" className="mb-4 w-full rounded-xl bg-black/[.06] px-4 py-3 text-[17px] outline-none placeholder:text-muted" /></form>
        {lista.length === 0 ? <p className="py-8 text-center text-muted">Nenhum paciente encontrado.</p> : (
          <ul className="divide-y divide-hairline">
            {lista.map((p) => (
              <li key={p.id}><Link href={`/pacientes/${p.id}`} className="flex items-center justify-between py-3 hover:opacity-70">
                <div><div className="text-[17px] font-medium">{p.nome}</div>
                  <div className="text-[14px] text-muted">Nasc. {p.nascimento}{p.nomeMae ? ` · Mãe: ${p.nomeMae}` : ""}</div></div>
                <span className="text-[13px] tabular-nums text-muted">{p.cns ? `CNS ${p.cns}` : "sem CNS"}</span></Link></li>))}
          </ul>)}
      </Card>
      {pode(s.perfil, "cidadao:escrever") && (<Card><h2 className="mb-4 text-[21px] font-semibold">Novo paciente</h2><FormCidadao /></Card>)}
    </Shell>
  );
}
