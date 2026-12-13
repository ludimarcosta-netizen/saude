import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { painelPreNatal } from "@/server/gestacao";
import { exigir, pode } from "@/server/rbac";
import { acao } from "./actions";
import { hoje as hojeBrasilia } from "@/server/estoque";
import { FormConsultaPreNatal, FormGestacao } from "./Formularios";

const dm = (d: string) => d.split("-").reverse().join("/");
const ROTULO: Record<string, string> = { HABITUAL: "Habitual", INTERMEDIARIO: "Intermediário", ALTO: "Alto" };
const COR: Record<string, string> = { HABITUAL: "text-ok", INTERMEDIARIO: "text-yellow-600", ALTO: "text-bad" };

export default async function PreNatal() {
  const s = await exigirSessao();
  exigir(s.perfil, "prontuario:ler");
  const p = await painelPreNatal(db, comoAtor(s));
  const escreve = pode(s.perfil, "prontuario:escrever");
  return (
    <Shell titulo="Pré-natal">
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Card><p className="text-[13px] text-muted">Gestantes ativas</p><p className="text-[34px] font-semibold tabular-nums">{p.ativas}</p></Card>
        <Card><p className="text-[13px] text-muted">Risco gestacional</p><p className="mt-1 text-[14px]">{Object.entries(p.risco).map(([r, n]) => <span key={r} className={`mr-3 ${COR[r]}`}>{ROTULO[r]} {n}</span>)}</p></Card>
        <Card><p className="text-[13px] text-muted">Consulta no 1º trimestre</p><p className="text-[22px] font-semibold tabular-nums">{p.comConsulta1Tri} <span className="text-[14px] font-normal text-muted">de {p.ativas}</span></p></Card>
        <Card><p className="text-[13px] text-muted">Com 6 ou mais consultas</p><p className="text-[22px] font-semibold tabular-nums">{p.seisOuMais} <span className="text-[14px] font-normal text-muted">de {p.ativas}</span></p></Card>
      </div>
      <Card className="mb-6"><h2 className="mb-2 text-[17px] font-semibold">Por faixa etária</h2>
        <p className="text-[14px]">{p.faixas.map((f) => <span key={f.rotulo} className="mr-4">{f.rotulo}: <b>{f.n}</b></span>)}</p></Card>
      {escreve && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Registrar gestação</h2><FormGestacao /></Card>}
      {escreve && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Registrar consulta de pré-natal</h2><FormConsultaPreNatal hoje={hojeBrasilia()} /></Card>}
      <Card>
        <h2 className="mb-2 text-[17px] font-semibold">Gestantes em acompanhamento</h2>
        {p.linhas.length === 0 ? <p className="py-6 text-center text-muted">Nenhuma gestação ativa nesta unidade.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2 pr-3">Paciente</th><th className="pr-3">Idade</th><th className="pr-3">DUM</th><th className="pr-3">DPP</th><th className="pr-3">Semanas</th><th className="pr-3">Consultas</th><th className="pr-3">Risco</th>{escreve && <th>Ações</th>}</tr></thead>
            <tbody className="divide-y divide-hairline">{p.linhas.map((l) => (
              <tr key={l.id}><td className="py-2 pr-3"><Link className="text-accent" href={`/pacientes/${l.cidadaoId}`}>{l.nome}</Link></td><td className="pr-3">{l.idade}</td><td className="pr-3 tabular-nums">{dm(l.dum)}</td><td className="pr-3 tabular-nums">{dm(l.dpp)}</td>
                <td className="pr-3">{l.semanas}</td><td className="pr-3">{l.consultas}{l.primeiroTrimestre ? "" : " · sem 1º tri"}</td><td className={`pr-3 ${COR[l.risco]}`}>{ROTULO[l.risco]}</td>
                {escreve && <td><form action={acao} className="flex flex-wrap items-center gap-2"><input type="hidden" name="id" value={l.id} />
                  <button name="risco" value={l.risco === "ALTO" ? "HABITUAL" : "ALTO"} className="text-accent hover:underline">{l.risco === "ALTO" ? "Risco habitual" : "Alto risco"}</button>
                  <select name="desfecho" defaultValue="" className="rounded-lg bg-black/[.06] px-2 py-1" aria-label="Desfecho"><option value="">Encerrar…</option><option value="PARTO_VAGINAL">Parto vaginal</option><option value="PARTO_CESAREO">Parto cesáreo</option><option value="ABORTO">Aborto</option><option value="OUTRO">Outro</option></select>
                  <select name="localParto" defaultValue="" className="rounded-lg bg-black/[.06] px-2 py-1" aria-label="Local do parto"><option value="">Local do parto…</option><option value="HOSPITAL">Hospital</option><option value="DOMICILIO">Domicílio</option><option value="OUTRO">Outro local</option></select>
                  {["FEBRE", "HEMORRAGIA", "INFECCAO", "PROBLEMA_MAMA"].map((c) => <label key={c} className="text-[12px]"><input type="checkbox" name="intercorrencias" value={c} /> {c.replace("_", " ").toLowerCase()}</label>)}
                  <button className="text-bad hover:underline">Confirmar</button></form></td>}</tr>))}</tbody></table></div>)}
      </Card>
    </Shell>
  );
}
