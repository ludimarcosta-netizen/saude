import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { acesso, usuario } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { hoje as hojeBrasilia } from "@/server/estoque";
import { exigir } from "@/server/rbac";
import { AGRUPAMENTOS, relatorioConsultasAgenda, SITUACOES } from "@/server/relatorio-consultas";

export const dynamic = "force-dynamic";
const br = (d: string) => d.split("-").reverse().join("/");
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const SIT: Record<string, string> = { AGENDADO: "Agendado", CHEGOU: "Chegou", CONSULTADO: "Consultado", FALTOU: "Faltante", CANCELADO: "Cancelado/desmarcado" };
const SEXO: Record<string, string> = { M: "Masculino", F: "Feminino" };
const campo = "mt-0.5 block rounded-lg border border-hairline bg-card bg-white px-1 py-0.5 text-[12px]";

type Q = Record<string, string | undefined>;
/** Relatório de consultas (SIGSS: Relatórios › Consultas): filtros por período, profissional, especialidade, situação, sexo, idade, urgência, demanda imediata e encaixe; sintético por agrupamento e analítico. */
export default async function RelatorioConsultas({ searchParams }: { searchParams: Promise<Q> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "prontuario:ler");
  const q = await searchParams;
  const hoje = hojeBrasilia();
  const de = ISO.test(q.de ?? "") ? q.de! : hoje.slice(0, 8) + "01", ate = ISO.test(q.ate ?? "") ? q.ate! : hoje;
  const profissionais = await db.selectDistinct({ id: usuario.id, nome: usuario.nome }).from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id))
    .where(and(eq(acesso.estabelecimentoId, s.estabelecimentoId), eq(usuario.ativo, true), isNull(usuario.excluidoEm), isNull(acesso.excluidoEm), or(inArray(acesso.perfil, ["MEDICO", "ENFERMEIRO", "ADMIN"]), sql`${usuario.cbo} ~ '^(22|251|322)'`))).orderBy(asc(usuario.nome));
  let r: Awaited<ReturnType<typeof relatorioConsultasAgenda>> | null = null, erro = "";
  try { r = await relatorioConsultasAgenda(db, comoAtor(s), { ...q, de, ate, agrupar: (q.agrupar ?? "PROFISSIONAL") as never, analitico: q.analitico === "1" } as never); }
  catch (e) { erro = e && typeof e === "object" && "issues" in e ? (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") : e instanceof Error ? e.message : "Erro"; }
  const sn = (nome: string, rot: string) => <label>{rot}<select name={nome} defaultValue={q[nome] ?? ""} className={campo}><option value="">Todos</option><option value="S">Sim</option><option value="N">Não</option></select></label>;
  return (
    <Shell titulo="Relatório de Consultas">
      <div className="janela mb-4">
        <form className="grid gap-x-3 gap-y-2 p-3 text-[12px] sm:grid-cols-4" aria-label="Filtros do relatório">
          <label>De *<input type="date" name="de" defaultValue={de} className={campo} /></label>
          <label>Até *<input type="date" name="ate" defaultValue={ate} className={campo} /></label>
          <label>Profissional<select name="profissionalId" defaultValue={q.profissionalId ?? ""} className={campo}><option value="">Todos</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          <label>Especialidade (CBO)<input name="cbo" inputMode="numeric" maxLength={6} defaultValue={q.cbo ?? ""} className={`${campo} w-28`} /></label>
          <label>Situação<select name="situacao" defaultValue={q.situacao ?? ""} className={campo}><option value="">Todas</option>{SITUACOES.map((x) => <option key={x} value={x}>{SIT[x]}</option>)}</select></label>
          <label>Sexo<select name="sexo" defaultValue={q.sexo ?? ""} className={campo}><option value="">Ambos</option><option value="M">Masculino</option><option value="F">Feminino</option></select></label>
          <label>Idade (anos)<span className="mt-0.5 flex items-center gap-1"><input name="idadeMin" type="number" min={0} max={130} defaultValue={q.idadeMin ?? ""} className={`${campo} mt-0 w-16`} />a<input name="idadeMax" type="number" min={0} max={130} defaultValue={q.idadeMax ?? ""} className={`${campo} mt-0 w-16`} /></span></label>
          <span />
          {sn("urgencia", "Urgência")}{sn("demandaImediata", "Demanda imediata (D.I)")}{sn("encaixe", "Encaixe")}
          <label>Agrupar por<select name="agrupar" defaultValue={q.agrupar ?? "PROFISSIONAL"} className={campo}>{Object.entries(AGRUPAMENTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="flex items-end gap-1 pb-1"><input type="checkbox" name="analitico" value="1" defaultChecked={q.analitico === "1"} />Analítico (lista de agendamentos)</label>
          <button className="self-end rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Gerar</button>
        </form>
        {erro && <p role="alert" className="px-3 pb-3 text-[13px] text-bad">{erro}</p>}
      </div>
      {r && (
        <Card className="mb-4">
          <h2 className="mb-1 text-[17px] font-semibold">{br(de)} a {br(ate)} · por {AGRUPAMENTOS[r.filtro.agrupar].toLowerCase()}</h2>
          <p className="mb-3 text-[13px] text-muted">{r.totais.total} agendamento(s) · {r.totais.consultado} consultado(s) · {r.totais.faltou} faltante(s) · {r.totais.cancelado} cancelado(s)/desmarcado(s)</p>
          {r.grupos.length === 0 ? <p className="text-muted">Nenhum agendamento no período.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-[13px]"><thead className="text-muted"><tr><th className="py-1 pr-3">{AGRUPAMENTOS[r.filtro.agrupar]}</th><th className="pr-3 text-right">Total</th><th className="pr-3 text-right">Agendado</th><th className="pr-3 text-right">Chegou</th><th className="pr-3 text-right">Consultado</th><th className="pr-3 text-right">Faltante</th><th className="text-right">Cancelado</th></tr></thead>
              <tbody className="divide-y divide-hairline">{r.grupos.map((g) => <tr key={g.chave}><td className="py-1 pr-3">{r.filtro.agrupar === "DIA" ? br(g.chave) : r.filtro.agrupar === "SITUACAO" ? SIT[g.chave] ?? g.chave : r.filtro.agrupar === "SEXO" ? SEXO[g.chave] ?? "Não informado" : g.chave}</td><td className="pr-3 text-right font-semibold tabular-nums">{g.total}</td><td className="pr-3 text-right tabular-nums">{g.agendado}</td><td className="pr-3 text-right tabular-nums">{g.chegou}</td><td className="pr-3 text-right tabular-nums">{g.consultado}</td><td className="pr-3 text-right tabular-nums">{g.faltou}</td><td className="text-right tabular-nums">{g.cancelado}</td></tr>)}</tbody></table></div>)}
        </Card>)}
      {r && r.filtro.analitico && (
        <Card><h2 className="mb-3 text-[17px] font-semibold">Agendamentos{r.truncado ? " (primeiros 500: refine os filtros)" : ""}</h2>
          <div className="overflow-x-auto"><table className="w-full text-left text-[13px]"><thead className="text-muted"><tr><th className="py-1 pr-3">Data</th><th className="pr-3">Hora</th><th className="pr-3">Paciente</th><th className="pr-3">Profissional</th><th className="pr-3">Situação</th><th>Marcas</th></tr></thead>
            <tbody className="divide-y divide-hairline">{r.linhas.map((l, i) => <tr key={i}><td className="py-1 pr-3 tabular-nums">{br(l.dia)}</td><td className="pr-3 tabular-nums">{l.hora}</td><td className="pr-3">{l.paciente}</td><td className="pr-3">{l.profissional}</td><td className="pr-3">{SIT[l.situacao] ?? l.situacao}{l.motivoCancelamento ? ` (${l.motivoCancelamento})` : ""}</td><td>{[l.urgencia && "U", l.demandaImediata && "DI", l.encaixe && "E"].filter(Boolean).join(" ")}</td></tr>)}</tbody></table></div></Card>)}
    </Shell>
  );
}
