import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { hoje } from "@/server/estoque";
import { relatorioConsultas, relatorioControlados, relatorioVacinas, relatorioVacinasAprazadas, relatorioExames } from "@/server/relatorios";
import { pode } from "@/server/rbac";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const br = (d: string) => d.split("-").reverse().join("/");

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const s = await exigirSessao();
  const q = await searchParams;
  const h = hoje();
  const de = ISO.test(q.de ?? "") ? q.de! : h.slice(0, 8) + "01", ate = ISO.test(q.ate ?? "") ? q.ate! : h;
  const ator = comoAtor(s);
  const [consultas, exames, controlados, vacinas, aprazadas] = await Promise.all([
    pode(s.perfil, "prontuario:ler") ? relatorioConsultas(db, ator, { de, ate }) : null,
    pode(s.perfil, "lab:ler") ? relatorioExames(db, ator, { de, ate }) : null,
    pode(s.perfil, "estoque:ler") ? relatorioControlados(db, ator, { de, ate }) : null,
    pode(s.perfil, "prontuario:ler") ? relatorioVacinas(db, ator, { de, ate }) : null,
    pode(s.perfil, "prontuario:ler") ? relatorioVacinasAprazadas(db, ator, { de, ate }) : null,
  ]);
  return (
    <Shell titulo="Relatórios">
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <label className="text-[13px] text-muted">De<input type="date" name="de" defaultValue={de} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink" /></label>
        <label className="text-[13px] text-muted">Até<input type="date" name="ate" defaultValue={ate} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink" /></label>
        <button className="rounded-full bg-accent px-5 py-2.5 text-[14px] text-white">Gerar</button>
        <span className="pb-2 text-[13px] text-muted">{br(de)} a {br(ate)}</span>
      </form>
      {consultas && (
        <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Consultas ({consultas.total})</h2>
          {consultas.porProfissional.length === 0 ? <p className="text-muted">Nenhum atendimento finalizado no período.</p> : (
            <table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2">Profissional</th><th>Atendimentos</th></tr></thead>
              <tbody className="divide-y divide-hairline">{consultas.porProfissional.map((x) => <tr key={x.profissional}><td className="py-2">{x.profissional}</td><td className="tabular-nums">{x.total}</td></tr>)}</tbody></table>)}</Card>)}
      {exames && (
        <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Exames</h2>
          {exames.porSituacao.length === 0 ? <p className="text-muted">Nenhum pedido no período.</p> : (
            <><p className="mb-2 text-[14px]">{exames.porSituacao.map((x) => <span key={x.situacao} className="mr-4">{x.situacao.toLowerCase()}: <b>{x.total}</b></span>)}</p>
              <p className="text-[13px] text-muted">Mais pedidos: {exames.maisPedidos.map((x) => `${x.exame} (${x.total})`).join(" · ")}</p></>)}</Card>)}
      {vacinas && (
        <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Vacinação (SI-PNI)</h2>
          {vacinas.doses.length === 0 ? <p className="text-muted">Nenhuma dose aplicada no período.</p> : (
            <><p className="mb-2 text-[14px] text-muted">{vacinas.pessoas} pessoa(s) vacinada(s)</p>
              <table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-1">Imunobiológico</th><th>Dose</th><th className="text-right">Doses aplicadas</th></tr></thead>
                <tbody className="divide-y divide-hairline">{vacinas.doses.map((x, i) => <tr key={i}><td className="py-2">{x.imunobiologico}</td><td>{x.dose}</td><td className="text-right tabular-nums">{x.total}</td></tr>)}</tbody></table></>)}
        </Card>)}
      {aprazadas && (
        <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Doses aprazadas (próxima dose até {br(ate)})</h2>
          {aprazadas.length === 0 ? <p className="text-muted">Nenhuma dose aprazada pendente.</p> : (
            <table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-1">Paciente</th><th>Imunobiológico</th><th>Última dose</th><th>Próxima dose</th></tr></thead>
              <tbody className="divide-y divide-hairline">{aprazadas.map((x) => <tr key={x.id}><td className="py-2">{x.nome}</td><td>{x.imunobiologico}</td><td>{x.dose}ª em {br(x.aplicadaEm)}</td><td className={x.atrasada ? "text-bad" : ""}>{br(x.proximaDose!)}{x.atrasada ? " (atrasada)" : ""}</td></tr>)}</tbody></table>)}</Card>)}
      {controlados && (
        <Card><div className="mb-3 flex items-center justify-between"><h2 className="text-[17px] font-semibold">Medicamentos controlados</h2><span className="flex gap-3 text-[13px]"><a className="text-accent" target="_blank" href="/imprimir/termo-controlados?tipo=ABERTURA">Termo de abertura</a><a className="text-accent" target="_blank" href="/imprimir/termo-controlados?tipo=ENCERRAMENTO">Termo de encerramento</a></span></div>
          {controlados.length === 0 ? <p className="text-muted">Nenhuma movimentação de controlado no período.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2 pr-3">Data</th><th className="pr-3">Produto</th><th className="pr-3">Lote</th><th className="pr-3">Tipo</th><th className="pr-3">Qtd</th><th className="pr-3">Paciente</th><th className="pr-3">Prescritor</th><th>Responsável</th></tr></thead>
              <tbody className="divide-y divide-hairline">{controlados.map((x, i) => <tr key={i}><td className="py-2 pr-3 tabular-nums">{x.em.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td><td className="pr-3">{x.produto}</td><td className="pr-3">{x.lote}</td><td className="pr-3">{x.tipo.replace("_", " ").toLowerCase()}</td><td className="pr-3 tabular-nums">{x.quantidade}</td><td className="pr-3">{x.paciente ?? "—"}</td><td className="pr-3">{x.prescritor ?? "—"}</td><td>{x.responsavel}</td></tr>)}</tbody></table></div>)}</Card>)}
    </Shell>
  );
}
