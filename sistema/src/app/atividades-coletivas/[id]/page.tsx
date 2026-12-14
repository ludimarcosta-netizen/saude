import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { AGRAVOS, detalheAtividade } from "@/server/atividade-coletiva";
import { derivarDeMarcadores, TEMA_PRATICA } from "@/lib/integracoes/esus/atividade-coletiva";
import { PUBLICO_ALVO } from "@/lib/integracoes/esus/dominios";
import { pode } from "@/server/rbac";
import { excluir, remover } from "../actions";
import { FormParticipante } from "../Formularios";

const th = "border-b border-hairline px-3 py-2";
const br = (d: string) => d.split("-").reverse().join("/");
/** Atividade coletiva: dados da ação, participantes nominais (com medidas) e exclusão. */
export default async function Atividade({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const d = await detalheAtividade(db, comoAtor(s), id).catch(() => null);
  if (!d) notFound();
  const { a } = d, escreve = pode(s.perfil, "prontuario:escrever");
  return (
    <Shell titulo="Procedimento Coletivo">
      <div className="janela">
        <div className="flex flex-wrap items-center gap-4 p-3 text-[12px]"><span>Data: <b>{br(a.data)}</b></span><span>Procedimento: <b>{a.procedimento}</b> {d.procedimento}</span><Link className="ml-auto text-accent" href="/atividades-coletivas">Voltar à lista</Link></div>
        <dl className="grid gap-x-6 gap-y-1 px-3 pb-3 text-[12px] sm:grid-cols-3">
          <div>Responsável: <b>{d.responsavel}</b></div><div>Apoio: {d.apoio.map((x) => x.nome).join(", ") || "—"}</div><div>Quantidade: <b>{a.quantidade}</b></div>
          <div>Competência: {a.competencia.slice(4)}/{a.competencia.slice(0, 4)}</div><div>CBO: {a.cbo ?? "—"}</div><div>Faixa de idade: {a.faixaIdade ?? "—"}</div>
          <div>Práticas: {derivarDeMarcadores(a.pse?.marcadores ?? []).praticas.map((c) => TEMA_PRATICA[c].nome).join(", ") || "—"} · Temas: {derivarDeMarcadores(a.pse?.marcadores ?? []).temas.map((c) => TEMA_PRATICA[c].nome).join(", ") || "—"} · Turno: {a.pse?.turno ? ["", "manhã", "tarde", "noite"][a.pse.turno] : "—"}</div><div>Público-alvo: {a.publicoAlvo.map((k) => PUBLICO_ALVO[k] ?? k).join(", ") || "—"}</div><div>Agravos: {a.agravos.map((k) => AGRAVOS[k as keyof typeof AGRAVOS] ?? k).join(", ") || "—"}</div>{a.pse && <div>PSE{a.pse.setor ? ` · setor ${a.pse.setor === "EDUCACAO" ? "educação" : "saúde"}` : ""}{a.pse.inep ? ` · INEP ${a.pse.inep}` : ""}{a.pse.turno ? ` · turno ${["", "manhã", "tarde", "noite"][a.pse.turno]}` : ""}{a.pse.marcadores.length ? ` · ${a.pse.marcadores.length} marcador(es)` : ""}</div>}
          {a.observacao && <div className="sm:col-span-3">Observação: {a.observacao}</div>}
        </dl>
      </div>
      <div className="janela mt-3">
        <div className="janela-titulo">Participantes ({d.participantes.length})</div>
        <div className="overflow-x-auto p-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Nome</th><th className={th}>Nascimento</th><th className={th}>CNS</th><th className={th}>Peso</th><th className={th}>Altura</th><th className={th}>Aval. alterada</th><th className={th}>Cessou fumo</th><th className={th}>Abandonou</th><th className={th}>Sessão</th>{escreve && <th className={th} />}</tr></thead>
            <tbody>
              {d.participantes.length === 0 && <tr><td colSpan={10} className="px-3 py-6 text-center text-muted">Nenhum participante nominal</td></tr>}
              {d.participantes.map(({ p, nome, nascimento, cns }) => (
                <tr key={p.id} className="border-b border-hairline"><td className="px-1">{nome}</td><td className="px-1 tabular-nums">{br(nascimento)}</td><td className="px-1 tabular-nums">{cns ?? ""}</td><td className="px-1 tabular-nums">{p.pesoKg ?? ""}</td><td className="px-1 tabular-nums">{p.alturaCm ?? ""}</td>
                  <td className="px-1 text-center">{p.avaliacaoAlterada ? "✔" : ""}</td><td className="px-1 text-center">{p.cessouFumo ? "✔" : ""}</td><td className="px-1 text-center">{p.abandonouGrupo ? "✔" : ""}</td><td className="px-1">{p.sessao ?? ""}</td>
                  {escreve && <td className="px-1"><form action={remover}><input type="hidden" name="atividadeId" value={a.id} /><input type="hidden" name="id" value={p.id} /><button className="text-bad">Remover</button></form></td>}</tr>))}
            </tbody>
          </table>
        </div>
      </div>
      {escreve && (<>
        <details open className="janela mt-3"><summary className="janela-titulo cursor-pointer">Incluir participante</summary><FormParticipante atividadeId={a.id} /></details>
        <form action={excluir} className="mt-3"><input type="hidden" name="id" value={a.id} /><button className="text-[12px] text-bad">Excluir esta atividade</button></form>
      </>)}
    </Shell>
  );
}
