import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { pode } from "@/server/rbac";
import { and, asc, eq, isNull } from "drizzle-orm";
import { acesso, usuario } from "@/db/schema";
import { hoje as hojeBrasilia } from "@/server/estoque";
import { equipesComMembros, familiasDaUnidade } from "@/server/territorio";
import { sairDaEquipe } from "./actions";
import { FormEquipe, FormFamilia, FormMembro, FormRiscoFamiliar } from "./Formularios";

export default async function Territorio() {
  const s = await exigirSessao();
  const ator = comoAtor(s);
  const [equipes, familias] = await Promise.all([equipesComMembros(db, ator), familiasDaUnidade(db, ator)]);
  const edita = pode(s.perfil, "cidadao:escrever");
  const profissionais = edita ? await db.selectDistinct({ id: usuario.id, nome: usuario.nome }).from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id)).where(and(eq(usuario.ativo, true), isNull(usuario.excluidoEm), eq(acesso.estabelecimentoId, s.estabelecimentoId))).orderBy(asc(usuario.nome)) : [];
  const hoje = hojeBrasilia();
  return (
    <Shell titulo="Território: equipes e famílias">
      <Card className="mb-6">
        <h2 className="mb-3 text-[21px] font-semibold">Equipes da unidade</h2>
        {equipes.length === 0 ? <p className="text-muted">Nenhuma equipe cadastrada nesta unidade.</p> : (
          <ul className="divide-y divide-hairline">{equipes.map((e) => (
            <li key={e.id} className="py-3 text-[15px]">
              <b>{e.nome}</b> <span className="text-muted">· INE {e.ine} · {e.membros.length} membro(s)</span>
              {e.membros.length > 0 && <ul className="mt-1 space-y-0.5 text-[14px]">{e.membros.map(({ m, nome, cbo }) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2"><span>{nome}{cbo ? ` · CBO ${cbo}` : ""}{m.microarea ? ` · microárea ${m.microarea}` : ""}{m.equipeMinima ? " · equipe mínima" : ""}</span><span className="text-muted">desde {m.entradaEm.split("-").reverse().join("/")}</span>
                  {edita && <form action={sairDaEquipe}><input type="hidden" name="id" value={m.id} /><button className="text-[12px] text-bad hover:underline">Encerrar</button></form>}</li>))}</ul>}
              {edita && <FormMembro equipeId={e.id} profissionais={profissionais} hoje={hoje} />}
            </li>))}</ul>)}
        {edita && <div className="mt-4 border-t border-hairline pt-4"><h3 className="mb-2 text-[15px] font-semibold">Nova equipe</h3><FormEquipe /></div>}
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
