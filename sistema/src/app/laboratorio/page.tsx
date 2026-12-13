import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exameDoDia, hojeBr, listarExames, modelosDosExames } from "@/server/laboratorio";
import { exigir, pode } from "@/server/rbac";
import { FormCancelar, FormColeta, FormEntrega, FormPedido, FormResultado, FormResultadoModelo } from "./Formularios";

export default async function Laboratorio({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "lab:ler");
  const itens = await listarExames(db, comoAtor(s), { pendentes: true });
  const modelos = await modelosDosExames(db, comoAtor(s), itens.filter((x) => x.e.status === "COLETADO").map((x) => x.e.id));
  const hoje = hojeBr();
  const [dia, entregar] = await Promise.all([exameDoDia(db, comoAtor(s), hoje), listarExames(db, comoAtor(s), { aEntregar: true })]);
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const aEntregar = q ? entregar.filter((x) => x.paciente.toLowerCase().includes(q) || x.e.nomeExame.toLowerCase().includes(q)) : entregar;
  const processa = pode(s.perfil, "lab:processar");
  return (
    <Shell titulo="Laboratório">
      <div className="janela mb-3">
        <div className="janela-titulo">Entrega De Resultados E Confirmação De Entrega</div>
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px]" aria-label="Buscar resultados">
          <label className="min-w-64 flex-1">Usuário do Serviço / Exame<input name="q" defaultValue={q} placeholder="Nome do paciente ou do exame" className="mt-0.5 block w-full border border-[#8aa3bb] bg-yellow-100 px-1.5 py-1 text-[13px]" /></label>
          <button className="border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-white">Buscar</button>
        </form>
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="bg-gradient-to-b from-[#f4f8fc] to-[#d5e2ef] text-left"><th className="border border-[#b9cadb] px-1">Usuário do Serviço / Exame</th><th className="border border-[#b9cadb] px-1">Data</th><th className="border border-[#b9cadb] px-1">Status</th><th className="border border-[#b9cadb] px-1">Resultado</th><th className="border border-[#b9cadb] px-1 text-center">Laudo</th><th className="border border-[#b9cadb] px-1 text-center">Entrega</th></tr></thead>
            <tbody>
              {aEntregar.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {aEntregar.map(({ e, paciente }) => (
                <tr key={e.id} className="border-b border-[#dfe8f1] hover:bg-[#f2f7fc]"><td className="px-1"><b>{paciente}</b><br /><span className="text-muted">{e.nomeExame}</span>{e.criticidade !== "NORMAL" && <b title={e.criticidade === "URGENCIA" ? "Urgência" : "Gestante"} className={`ml-1 rounded px-1 text-[10px] text-white ${e.criticidade === "URGENCIA" ? "bg-[#d00000]" : "bg-[#c9558d]"}`}>{e.criticidade === "URGENCIA" ? "URGÊNCIA" : "GESTANTE"}</b>}</td><td className="px-1 tabular-nums">{e.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td><td className="px-1">Confirmado e liberado</td><td className="px-1">{e.resultado} {e.unidade}</td><td className="px-1 text-center"><a href={`/imprimir/laudo/${e.id}`} target="_blank" className="text-accent">Imprimir</a></td><td className="px-1 text-center">{processa && <FormEntrega id={e.id} />}</td></tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{aEntregar.length} resultado(s) aguardando entrega</p>
        </div>
      </div>
      {pode(s.perfil, "lab:solicitar") && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Solicitar exame</h2><FormPedido /></Card>}
      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Fila ({itens.length})</h2>
        {itens.length === 0 && <p className="text-muted">Nenhum exame pendente.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {itens.map(({ e, paciente }) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span><span className="font-medium">{e.nomeExame}</span> · {paciente} · <span className="text-muted">{e.status === "SOLICITADO" ? "Aguardando coleta" : "Coletado"}</span> · <a href={`/imprimir/exames/${e.cidadaoId}`} target="_blank" className="text-accent">Imprimir requisição</a></span>
              {processa && <span className="flex flex-wrap items-center gap-2">{e.status === "SOLICITADO" ? <FormColeta id={e.id} /> : modelos.get(e.id) ? <FormResultadoModelo id={e.id} modelo={modelos.get(e.id)!} /> : <FormResultado id={e.id} />}<FormCancelar id={e.id} /></span>}
            </li>))}
        </ul>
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
