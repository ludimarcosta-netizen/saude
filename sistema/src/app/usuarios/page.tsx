import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { profissionaisDaUnidade } from "@/server/profissional";
import { pode } from "@/server/rbac";
import { FormProfissional } from "./Formulario";

export default async function Usuarios() {
  const s = await exigirSessao();
  if (!pode(s.perfil, "usuario:gerir")) return <Shell titulo="Profissionais"><Card><p className="text-muted">Somente o administrador gerencia profissionais.</p></Card></Shell>;
  const lista = await profissionaisDaUnidade(db, comoAtor(s));
  const faltam = lista.filter((u) => u.ativo && (!u.cns || !u.cbo)).length;
  return (
    <Shell titulo="Profissionais da unidade">
      <Card>
        <p className="mb-3 text-[14px] text-muted">CNS e CBO são exigidos no BPA e no e-SUS. {faltam > 0 ? `${faltam} profissional(is) ativo(s) sem um dos dois.` : "Todos os ativos estão completos."}</p>
        <ul className="divide-y divide-hairline">
          {lista.map((u) => (
            <li key={u.id} className="space-y-2 py-3">
              <div className="text-[15px]"><b>{u.nome}</b> <span className="text-muted">· {u.login}{u.ativo ? "" : " · inativo"}</span></div>
              <FormProfissional id={u.id} cns={u.cns} cbo={u.cbo} />
            </li>))}
        </ul>
      </Card>
    </Shell>
  );
}
