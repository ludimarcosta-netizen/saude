import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { SITUACOES, TIPOS_FILA, listarSolicitacoes } from "@/server/recepcao";
import { Folha } from "../Folha";

const td = "border border-black/40 px-1 py-0.5";
const br = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
const quando = (d: Date) => { const i = new Date(d.getTime() - 3 * 3600000).toISOString(); return `${i.slice(0, 10).split("-").reverse().join("/")} ${i.slice(11, 16)}`; };

/** Relatório da Recepção (SIGSS: relatorioAtbaRecepcao): mesmos filtros da tela, com totais por situação. */
export default async function ImprimirRecepcao({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await exigirSessao();
  const sp = await searchParams, ator = comoAtor(s);
  const r = await listarSolicitacoes(db, ator, { de: sp.de, ate: sp.ate, por: sp.por === "agendamento" ? "agendamento" : "solicitacao", tipo: sp.tipo, filaId: sp.filaId, situacao: sp.situacao });
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  return (
    <Folha titulo="Recepção — solicitações de serviço" unidade={u.nome} cnes={u.cnes}>
      <p className="mb-3 text-[12px]">Período ({sp.por === "agendamento" ? "agendamento" : "solicitação"}): {br(r.de)} a {br(r.ate)}{sp.tipo && sp.tipo in TIPOS_FILA ? ` · Tipo: ${TIPOS_FILA[sp.tipo as keyof typeof TIPOS_FILA]}` : ""}{sp.situacao && sp.situacao in SITUACOES ? ` · Situação: ${SITUACOES[sp.situacao as keyof typeof SITUACOES]}` : ""}
        {r.resumo.length > 0 && ` · ${r.resumo.map((x) => `${SITUACOES[x.situacao as keyof typeof SITUACOES]}: ${x.n}`).join(" · ")}`}{r.truncado ? " · (500 mais recentes)" : ""}</p>
      <table className="w-full border-collapse text-[12px]">
        <thead><tr className="text-left"><th className={td}>Solicitação</th><th className={td}>Paciente</th><th className={td}>Fila</th><th className={td}>Procedimento</th><th className={td}>Agendamento</th><th className={td}>Situação</th></tr></thead>
        <tbody>{r.itens.map(({ s: x, fila, paciente, proc }) => (
          <tr key={x.id} className="break-inside-avoid"><td className={`${td} tabular-nums`}>{quando(x.solicitadoEm)}</td><td className={td}>{paciente}</td><td className={td}>{fila}</td><td className={td}>{x.procedimento ? `${x.procedimento} ${proc ?? ""}` : ""}</td><td className={`${td} tabular-nums`}>{br(x.agendamentoData)} {x.agendamentoHora}</td><td className={td}>{SITUACOES[x.situacao as keyof typeof SITUACOES]}</td></tr>))}</tbody>
      </table>
    </Folha>
  );
}
