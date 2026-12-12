import { notFound } from "next/navigation";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { mapaDiarioConsultas, MODELOS_MDC } from "@/server/agenda";
import { Folha } from "../Folha";

const td = "border border-black/40 px-1 py-1";
const br = (d: string) => d.split("-").reverse().join("/");
/** MDC: lista impressa da agenda do profissional no dia (Modelo 1 com assinatura, 2 sem, 3 com endereço, em branco). */
export default async function ImprimirMdc({ searchParams }: { searchParams: Promise<{ dia?: string; prof?: string; modelo?: string; de?: string; ate?: string }> }) {
  const s = await exigirSessao();
  const q = await searchParams;
  if (!q.dia || !q.prof || !q.modelo || !(q.modelo in MODELOS_MDC)) notFound();
  const x = await mapaDiarioConsultas(db, comoAtor(s), { dia: q.dia, prof: q.prof, modelo: q.modelo as keyof typeof MODELOS_MDC, de: q.de || undefined, ate: q.ate || undefined });
  const assina = x.modelo === "1", endereco = x.modelo === "3";
  return (
    <Folha titulo="Mapa diário de consultas" unidade={x.unidade.nome} cnes={x.unidade.cnes}>
      <p className="mb-3 text-[13px]">Profissional: <b>{x.profissional.nome}</b>{x.profissional.cbo ? ` · CBO ${x.profissional.cbo}` : ""} · Data: <b>{br(x.dia)}</b></p>
      <table className="w-full border-collapse text-[12px]">
        <thead><tr className="text-left"><th className={td}>Hora</th><th className={td}>Usuário do serviço</th><th className={td}>Nascimento</th><th className={td}>CNS</th>{endereco && <th className={td}>Endereço</th>}{assina && <th className={td}>Assinatura</th>}</tr></thead>
        <tbody>{x.linhas.map((l, i) => (
          <tr key={i} className="break-inside-avoid h-7"><td className={`${td} tabular-nums`}>{l.hora}</td><td className={td}>{l.paciente?.nome ?? ""}</td><td className={`${td} tabular-nums`}>{l.paciente ? br(l.paciente.nascimento) : ""}</td><td className={`${td} tabular-nums`}>{l.paciente?.cns ?? ""}</td>{endereco && <td className={td}>{l.paciente?.endereco ?? ""}</td>}{assina && <td className={`${td} w-40`} />}</tr>))}</tbody>
      </table>
      {x.linhas.length === 0 && <p className="mt-4">Nenhum horário no período.</p>}
    </Folha>
  );
}
