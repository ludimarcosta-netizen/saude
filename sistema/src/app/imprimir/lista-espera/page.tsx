import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarEspera, SITUACOES, TIPOS } from "@/server/lista-espera";
import { Folha } from "../Folha";

const dataBr = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
const td = "border border-black/40 px-1 py-0.5";
/** Lista de Espera para impressão (SIGSS: Imprimir): mesmos filtros da tela, com posição, gravidade e situação. */
export default async function ImprimirListaEspera({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await exigirSessao();
  const sp = await searchParams;
  const ator = comoAtor(s);
  const itens = await listarEspera(db, ator, { protocolo: sp.protocolo, tipo: sp.tipo, situacao: sp.situacao, q: sp.q, cbo: sp.cbo, de: sp.de, ate: sp.ate });
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  return (
    <Folha titulo="Lista de espera" unidade={u.nome} cnes={u.cnes}>
      <p className="mb-3 text-[12px]">Situação: {SITUACOES[(sp.situacao ?? "ESP") as keyof typeof SITUACOES] ?? "Todas"}{sp.tipo && sp.tipo in TIPOS ? ` · Tipo: ${TIPOS[sp.tipo as keyof typeof TIPOS]}` : ""}{sp.cbo ? ` · CBO ${sp.cbo}` : ""} · {itens.length} registro(s) · emitido em {dataBr(new Date())}</p>
      <table className="w-full border-collapse text-[12px]">
        <thead><tr className="text-left"><th className={td}>Protocolo</th><th className={td}>Tipo</th><th className={td}>Nome</th><th className={td}>Especialidade / procedimento</th><th className={td}>Grav.</th><th className={td}>Entrada</th><th className={td}>Pos.</th><th className={td}>Situação</th></tr></thead>
        <tbody>{itens.map(({ e, nome, posicao }) => (
          <tr key={e.id} className="break-inside-avoid"><td className={`${td} tabular-nums`}>{e.protocolo}</td><td className={td}>{e.tipo}</td><td className={td}>{nome}</td><td className={td}>{[e.cboNome ?? e.cbo, e.procedimento].filter(Boolean).join(" · ")}</td><td className={`${td} text-center`}>{e.gravidade}</td><td className={`${td} tabular-nums`}>{dataBr(e.criadoEm)}</td><td className={`${td} text-center`}>{posicao ?? ""}</td><td className={td}>{SITUACOES[e.situacao as keyof typeof SITUACOES] ?? e.situacao}</td></tr>))}</tbody>
      </table>
    </Folha>
  );
}
