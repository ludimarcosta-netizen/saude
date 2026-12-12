import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exameDoDia, hojeBr, listarExames } from "@/server/laboratorio";
import { exigir, pode } from "@/server/rbac";
import { FormCancelar, FormColeta, FormEntrega, FormPedido, FormResultado } from "./Formularios";

export default async function Laboratorio() {
  const s = await exigirSessao();
  exigir(s.perfil, "lab:ler");
  const itens = await listarExames(db, comoAtor(s), { pendentes: true });
  const hoje = hojeBr();
  const [dia, entregar] = await Promise.all([exameDoDia(db, comoAtor(s), hoje), listarExames(db, comoAtor(s), { aEntregar: true })]);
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
              <span><span className="font-medium">{e.nomeExame}</span> · {paciente} · <span className="text-muted">{e.status === "SOLICITADO" ? "Aguardando coleta" : "Coletado"}</span> · <a href={`/imprimir/exames/${e.cidadaoId}`} target="_blank" className="text-accent">Imprimir requisição</a></span>
              {processa && <span className="flex flex-wrap items-center gap-2">{e.status === "SOLICITADO" ? <FormColeta id={e.id} /> : <FormResultado id={e.id} />}<FormCancelar id={e.id} /></span>}
            </li>))}
        </ul>
      </Card>
      <Card className="mt-6">
        <h2 className="mb-3 text-[17px] font-semibold">Resultados a entregar ({entregar.length})</h2>
        {entregar.length === 0 && <p className="text-muted">Nenhum resultado aguardando entrega.</p>}
        <ul className="divide-y divide-hairline text-[14px]">{entregar.map(({ e, paciente }) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><span><span className="font-medium">{e.nomeExame}</span> · {paciente} · {e.resultado} {e.unidade}</span><span className="flex items-center gap-3"><a href={`/imprimir/laudo/${e.id}`} target="_blank" className="text-accent">Imprimir laudo</a>{processa && <FormEntrega id={e.id} />}</span></li>))}</ul>
      </Card>
      <Card className="mt-6">
        <h2 className="mb-3 text-[17px] font-semibold">Pedidos de hoje por paciente</h2>
        {dia.length === 0 ? <p className="text-muted">Nenhum pedido hoje.</p> : (
          <table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2">Paciente</th><th>Exames</th><th>Realizados</th><th>Faltantes</th><th>Cancelados</th></tr></thead>
            <tbody className="divide-y divide-hairline">{dia.map((g) => <tr key={g.cidadaoId}><td className="py-2">{g.paciente}</td><td>{g.total}</td><td>{g.realizados}</td><td>{g.faltantes}</td><td>{g.cancelados}</td></tr>)}</tbody></table>)}
      </Card>
      <p className="mt-6 text-[13px] text-muted">Registro local de pedidos e resultados. Integração com a RNDS (resultado de exame) ainda não implementada.</p>
    </Shell>
  );
}
