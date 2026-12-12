import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exigir } from "@/server/rbac";
import { visitasDaUnidade } from "@/server/visita";

const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const DESFECHO: Record<number, string> = { 1: "Realizada", 2: "Recusada", 3: "Ausente" };
const dm = (d: string) => d.split("-").reverse().join("/");

export default async function PainelAcs({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string; agente?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "prontuario:ler");
  const q = await searchParams;
  const ok = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const ate = ok(q.ate) ?? hoje(), de = ok(q.de) ?? ate.slice(0, 8) + "01";
  const todas = await visitasDaUnidade(db, comoAtor(s), { de, ate });
  const agentes = [...new Map(todas.map((x) => [x.v.profissionalId, x.agente])).entries()];
  const linhas = q.agente ? todas.filter((x) => x.v.profissionalId === q.agente) : todas;
  const resumo = agentes.map(([id, nome]) => ({ id, nome, n: todas.filter((x) => x.v.profissionalId === id).length, real: todas.filter((x) => x.v.profissionalId === id && x.v.desfecho === 1).length }));
  return (
    <Shell titulo="Painel das ACS">
      <form className="mb-4 flex flex-wrap items-end gap-3 text-[14px]">
        <label>De<input name="de" type="date" defaultValue={de} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2" /></label>
        <label>Até<input name="ate" type="date" defaultValue={ate} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2" /></label>
        <label>Agente<select name="agente" defaultValue={q.agente ?? ""} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2"><option value="">Todos</option>{agentes.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <button className="rounded-full bg-accent px-5 py-2.5 text-white">Buscar</button>
      </form>
      <Card className="mb-6">
        <h2 className="mb-2 text-[17px] font-semibold">Resumo do período ({dm(de)} a {dm(ate)})</h2>
        {resumo.length === 0 ? <p className="text-muted">Nenhuma visita no período.</p> : (
          <ul className="divide-y divide-hairline text-[14px]">{resumo.map((r) => <li key={r.id} className="flex justify-between py-2"><Link className="text-accent" href={`/acs?de=${de}&ate=${ate}&agente=${r.id}`}>{r.nome}</Link><span>{r.n} visitas · {r.real} realizadas</span></li>)}</ul>)}
      </Card>
      <Card>
        <h2 className="mb-2 text-[17px] font-semibold">Visitas{linhas.length === 500 ? " (primeiras 500)" : ""}</h2>
        {linhas.length === 0 ? <p className="py-6 text-center text-muted">Nada neste filtro.</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2 pr-3">Data</th><th className="pr-3">Hora</th><th className="pr-3">Paciente</th><th className="pr-3">Agente</th><th className="pr-3">Desfecho</th><th>Imóvel</th></tr></thead>
            <tbody className="divide-y divide-hairline">{linhas.map(({ v, paciente, agente }) => (
              <tr key={v.id}><td className="py-2 pr-3 tabular-nums">{dm(v.dataVisita)}</td><td className="pr-3 tabular-nums">{v.horaInicio ?? "—"}{v.horaFim ? `–${v.horaFim}` : ""}</td>
                <td className="pr-3"><Link className="text-accent" href={`/pacientes/${v.cidadaoId}`}>{paciente}</Link></td><td className="pr-3">{agente}</td><td className="pr-3">{DESFECHO[v.desfecho]}</td>
                <td className="text-muted">{[v.riscoDengue && "dengue", v.novaConstrucao && "nova construção", v.higiene && `higiene ${v.higiene.toLowerCase()}`, v.conservacao && `conserv. ${v.conservacao.toLowerCase()}`].filter(Boolean).join(", ") || "—"}</td></tr>))}</tbody></table></div>)}
      </Card>
    </Shell>
  );
}
