import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { pode } from "@/server/rbac";
import { equipesDaUnidade, familiasDaUnidade } from "@/server/territorio";
import { FormFamilia, FormRiscoFamiliar } from "./Formularios";

export default async function Territorio() {
  const s = await exigirSessao();
  const ator = comoAtor(s);
  const [equipes, familias] = await Promise.all([equipesDaUnidade(db, ator), familiasDaUnidade(db, ator)]);
  return (
    <Shell titulo="Território: equipes e famílias">
      <Card className="mb-6">
        <h2 className="mb-3 text-[21px] font-semibold">Equipes da unidade</h2>
        {equipes.length === 0 ? <p className="text-muted">Nenhuma equipe cadastrada nesta unidade.</p> : (
          <ul className="divide-y divide-hairline">{equipes.map((e) => <li key={e.id} className="py-2 text-[15px]">{e.nome} <span className="text-muted">· INE {e.ine}</span></li>)}</ul>)}
      </Card>
      <Card className="mb-6">
        <h2 className="mb-3 text-[21px] font-semibold">Famílias ativas (50 mais recentes)</h2>
        {familias.length === 0 ? <p className="text-muted">Nenhuma família cadastrada nesta unidade.</p> : (
          <ul className="divide-y divide-hairline">
            {familias.map((f) => (
              <li key={f.id} className="py-2 text-[15px]">
                <b>{f.responsavel ?? "—"}</b> <span className="text-muted">· {f.membros} membro(s){f.numero ? ` · prontuário ${f.numero}` : ""}{f.bolsaFamilia ? " · Bolsa Família" : ""}</span>{f.risco && <span className={`ml-2 rounded-full px-2 py-0.5 text-[12px] ${f.risco === "R3" ? "bg-bad/15 text-bad" : f.risco === "R2" ? "bg-yellow-100 text-yellow-800" : "bg-ok/15 text-ok"}`}>Risco {f.risco}</span>}
                {pode(s.perfil, "cidadao:escrever") && <details className="mt-1"><summary className="cursor-pointer text-[13px] text-accent">Estratificar risco familiar</summary><FormRiscoFamiliar familiaId={f.id} /></details>}
                <p className="text-muted">{[f.logradouro && `${f.logradouro}${f.numeroEnd ? `, ${f.numeroEnd}` : ""}`, f.complemento, f.bairro].filter(Boolean).join(" · ") || "Endereço não informado"}</p>
              </li>))}
          </ul>)}
      </Card>
      {pode(s.perfil, "cidadao:escrever") && <Card><h2 className="mb-4 text-[21px] font-semibold">Nova família</h2><FormFamilia /></Card>}
    </Shell>
  );
}
