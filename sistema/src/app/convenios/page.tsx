import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarConvenios } from "@/server/convenio";
import { pode } from "@/server/rbac";
import { alternar } from "./actions";
import { FormConvenio } from "./FormConvenio";

export default async function Convenios() {
  const s = await exigirSessao();
  const itens = await listarConvenios(db, comoAtor(s));
  const gere = pode(s.perfil, "usuario:gerir");
  return (
    <Shell titulo="Convênios">
      {gere && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Novo convênio</h2><FormConvenio /></Card>}
      <Card>
        <ul className="divide-y divide-hairline text-[15px]">{itens.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-2"><span><b>{c.nome}</b>{c.codigoAns ? ` · ANS ${c.codigoAns}` : ""}{c.restrito ? " · restrito" : ""}{c.usoHospitalar ? " · uso hospitalar" : ""}{!c.ativo ? <span className="text-muted"> · inativo</span> : null}</span>
            {gere && <form action={alternar}><input type="hidden" name="id" value={c.id} /><button className="text-[13px] text-accent">{c.ativo ? "Inativar" : "Ativar"}</button></form>}</li>))}</ul>
      </Card>
    </Shell>
  );
}
