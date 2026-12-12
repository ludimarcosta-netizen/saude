import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { evolucaoEnfermagemParaImpressao } from "@/server/pronto-atendimento";
import { Folha } from "../../Folha";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const br = (d: string) => d.split("-").reverse().join("/");
export default async function ImprimirEvolucao({ params, searchParams }: { params: Promise<{ cidadaoId: string }>; searchParams: Promise<{ de?: string; ate?: string }> }) {
  const s = await exigirSessao();
  const q = await searchParams;
  const x = await evolucaoEnfermagemParaImpressao(db, comoAtor(s), (await params).cidadaoId, { de: ISO.test(q.de ?? "") ? q.de : undefined, ate: ISO.test(q.ate ?? "") ? q.ate : undefined });
  return (
    <Folha titulo="Evolução de enfermagem" unidade={x.unidade.nome} cnes={x.unidade.cnes}>
      <p className="mb-4">Paciente: <b>{x.paciente.nome}</b> · Nascimento {br(x.paciente.nascimento)}{x.paciente.cns ? ` · CNS ${x.paciente.cns}` : ""}</p>
      <ul className="space-y-4">
        {x.registros.map(({ r, autor, cbo }) => (
          <li key={r.id} className="break-inside-avoid border-b border-black/20 pb-3">
            <p className="text-[13px] font-semibold">{r.registradoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })} · {autor}{cbo ? ` (CBO ${cbo})` : ""}</p>
            <p className="whitespace-pre-wrap">{r.texto}</p>
          </li>))}
      </ul>
    </Folha>
  );
}
