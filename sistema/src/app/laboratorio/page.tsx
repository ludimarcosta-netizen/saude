import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarExames } from "@/server/laboratorio";
import { exigir, pode } from "@/server/rbac";
import { FormColeta, FormPedido, FormResultado } from "./Formularios";

export default async function Laboratorio() {
  const s = await exigirSessao();
  exigir(s.perfil, "lab:ler");
  const itens = await listarExames(db, comoAtor(s), { pendentes: true });
  const processa = pode(s.perfil, "lab:processar");
  return (
    <Shell titulo="Laboratório">
      {pode(s.perfil, "lab:solicitar") && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Solicitar exame</h2><FormPedido /></Card>}
      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Fila ({itens.length})</h2>
        {itens.length === 0 && <p className="text-muted">Nenhum exame pendente.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {itens.map(({ e, paciente }) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span><span className="font-medium">{e.nomeExame}</span> · {paciente} · <span className="text-muted">{e.status === "SOLICITADO" ? "Aguardando coleta" : "Coletado"}</span></span>
              {processa && (e.status === "SOLICITADO" ? <FormColeta id={e.id} /> : <FormResultado id={e.id} />)}
            </li>))}
        </ul>
      </Card>
      <p className="mt-6 text-[13px] text-muted">Registro local de pedidos e resultados. Integração com a RNDS (resultado de exame) ainda não implementada.</p>
    </Shell>
  );
}
