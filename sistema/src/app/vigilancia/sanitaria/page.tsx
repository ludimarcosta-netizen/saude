import { and, asc, eq, inArray, isNull, like, or, sql } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { acesso, sigtapProcedimento, usuario } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exigir, pode } from "@/server/rbac";
import { hoje as hojeBr } from "@/server/vigilancia";
import { buscarEstabelecimentosVisa, listarVisitas } from "@/server/vigilancia-sanitaria";
import { cancelar } from "./actions";
import { FormConcluir, FormEstabelecimento, FormFotoVisita, FormVisita } from "./Formularios";

export const dynamic = "force-dynamic";
const br = (d: string) => d.split("-").reverse().join("/");
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const SIT: Record<string, string> = { AGENDADA: "Agendada", REALIZADA: "Realizada", CANCELADA: "Cancelada" };

/** Vigilância sanitária (SIGSS: contribuintes e visitas de agentes): estabelecimentos fiscalizados, visitas com procedimentos 01.02 e produção. */
export default async function Sanitaria({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string; situacao?: string; q?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "vigilancia:ler");
  const q = await searchParams;
  const hoje = hojeBr();
  const de = ISO.test(q.de ?? "") ? q.de! : hoje.slice(0, 8) + "01", ate = ISO.test(q.ate ?? "") ? q.ate! : hoje;
  const escreve = pode(s.perfil, "vigilancia:notificar");
  const ator = comoAtor(s);
  const [visitas, estabs, agentes, procs] = await Promise.all([
    listarVisitas(db, ator, { de, ate, situacao: q.situacao }),
    buscarEstabelecimentosVisa(db, ator, q.q ?? ""),
    escreve ? db.selectDistinct({ id: usuario.id, nome: usuario.nome }).from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id)).where(and(eq(usuario.ativo, true), isNull(usuario.excluidoEm), isNull(acesso.excluidoEm), eq(acesso.estabelecimentoId, s.estabelecimentoId), or(inArray(acesso.perfil, ["MEDICO", "ENFERMEIRO", "ADMIN"]), sql`${usuario.cbo} ~ '^(22|251|322|352|515)'`))).orderBy(asc(usuario.nome)) : [],
    escreve ? db.select({ id: sigtapProcedimento.codigo, nome: sigtapProcedimento.nome }).from(sigtapProcedimento).where(like(sigtapProcedimento.codigo, "0102%")).orderBy(asc(sigtapProcedimento.codigo)).limit(120) : [],
  ]);
  const th = "border-b border-hairline px-3 py-2";
  return (
    <Shell titulo="Vigilância Sanitária">
      <div className="janela mb-4">
        <div className="janela-titulo">Visitas dos agentes</div>
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px]" aria-label="Filtros de visitas">
          <label>De<input type="date" name="de" defaultValue={de} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <label>Até<input type="date" name="ate" defaultValue={ate} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <label>Situação<select name="situacao" defaultValue={q.situacao ?? ""} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5"><option value="">Todas</option>{Object.entries(SIT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
        </form>
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Data</th><th className={th}>Estabelecimento</th><th className={th}>Processo</th><th className={th}>Agentes</th><th className={th}>Procedimentos</th><th className={th}>Situação</th><th className={th} /></tr></thead>
            <tbody>
              {visitas.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {visitas.map(({ v, nome, fantasia, itens, fotos, nomesAgentes }) => (
                <tr key={v.id} className="border-b border-hairline align-top">
                  <td className="px-1 tabular-nums">{br(v.data)}{v.hora ? ` ${v.hora}` : ""}</td>
                  <td className="px-1"><b>{nome}</b>{fantasia ? <><br /><span className="text-muted">{fantasia}</span></> : null}</td>
                  <td className="px-1">{v.processo ?? ""}</td><td className="px-1">{nomesAgentes.join(", ")}</td>
                  <td className="px-1">{itens.map((i) => i.procedimento).join(", ")}</td>
                  <td className="px-1">
                    {SIT[v.situacao] ?? v.situacao}
                    {fotos.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {fotos.map((f) => (
                          <a key={f.id} href={`/vigilancia/sanitaria/foto/${f.id}`} target="_blank" rel="noreferrer" className="text-[11px] text-accent underline" title={f.descricao ?? f.nome}>
                            📷 {f.descricao || f.nome}
                          </a>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-1 space-y-1">
                    {escreve && v.situacao === "AGENDADA" && (<div className="space-y-1"><FormConcluir id={v.id} procedimentos={procs} /><form action={cancelar}><input type="hidden" name="id" value={v.id} /><button className="text-[12px] text-bad hover:underline">Cancelar</button></form></div>)}
                    {escreve && <FormFotoVisita visitaId={v.id} />}
                  </td>
                </tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{visitas.length} registro(s)</p>
        </div>
      </div>
      {escreve && <Card className="mb-4"><h2 className="mb-3 text-[17px] font-semibold">Registrar visita</h2><FormVisita estabelecimentos={estabs.map((e) => ({ id: e.id, nome: e.nomeFantasia ? `${e.nome} (${e.nomeFantasia})` : e.nome }))} agentes={agentes} procedimentos={procs} hoje={hoje} /></Card>}
      <Card className="mb-4">
        <h2 className="mb-3 text-[17px] font-semibold">Estabelecimentos ({estabs.length}{estabs.length === 100 ? "+" : ""})</h2>
        <form className="mb-3 flex gap-2 text-[13px]" aria-label="Buscar estabelecimento"><input name="q" defaultValue={q.q ?? ""} placeholder="Nome, fantasia, CNPJ ou CPF" className="w-72 rounded-xl bg-black/[.06] px-3 py-1.5 outline-none" /><button className="rounded-full bg-black/[.06] px-4 py-1.5">Buscar</button></form>
        <ul className="max-h-60 divide-y divide-hairline overflow-y-auto text-[13px]">{estabs.map((e) => <li key={e.id} className="py-1.5"><b>{e.nome}</b>{e.nomeFantasia ? ` · ${e.nomeFantasia}` : ""} <span className="text-muted">{e.tipoPessoa === "J" ? "PJ" : "PF"}{e.documento ? ` ${e.documento}` : ""}{e.alvara ? ` · alvará ${e.alvara}` : ""}</span></li>)}</ul>
      </Card>
      {escreve && <Card><h2 className="mb-3 text-[17px] font-semibold">Novo estabelecimento</h2><FormEstabelecimento /></Card>}
    </Shell>
  );
}
