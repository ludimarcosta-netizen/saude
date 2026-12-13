import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { prontuarioDaInternacao, resumoDeDoses } from "@/server/hospitalar";
import { pode } from "@/server/rbac";
import { gerarReceitaDeAlta } from "./actions";
import { FormDose, FormEvolucao, FormPrescricao, FormSuspender } from "./Formularios";

const dh = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

export default async function Prontuario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await exigirSessao();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const r = await prontuarioDaInternacao(db, comoAtor(s), id).catch(() => null);
  if (!r) notFound();
  const doses = await resumoDeDoses(db, comoAtor(s), id);
  const ativa = r.internacao.status === "INTERNADO";
  return (
    <Shell titulo={r.paciente}>
      <p className="mb-4 text-[14px] text-muted"><Link href="/internacao" className="text-accent">← Mapa de leitos</Link> · {ativa ? "Internado" : "Alta"} desde {dh(r.internacao.admitidoEm)} · CID {r.internacao.cidPrincipal}</p>
      <Card className="mb-6">
        <h2 className="mb-3 text-[17px] font-semibold">Prescrição</h2>
        {ativa && pode(s.perfil, "prescricao:escrever") && <div className="mb-4"><FormPrescricao internacaoId={id} /></div>}
        {r.prescricao.some((p) => p.tipo === "ALTA" && p.status === "ATIVA") && pode(s.perfil, "prontuario:escrever") && <form action={gerarReceitaDeAlta} className="mb-3"><input type="hidden" name="internacaoId" value={id} /><button className="rounded-full bg-black/[.06] px-3 py-1 text-[13px]">Gerar receita de alta (imprimir)</button></form>}
        {r.prescricao.length === 0 && <p className="text-muted">Nenhum item prescrito.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {r.prescricao.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className={p.status === "SUSPENSA" ? "text-muted line-through" : ""}>{p.tipo !== "MEDICAMENTO" && <b className={`mr-1 rounded px-1 text-[10px] text-white ${p.tipo === "ALTA" ? "bg-[#2f5b87]" : "bg-[#6b7c93]"}`}>{p.tipo === "ALTA" ? "ALTA" : "CUIDADO"}</b>}<span className="font-medium">{p.descricao}</span>{p.tipo === "CUIDADO" ? "" : ` · ${p.dose} · ${p.via}`} · {p.frequencia}
                {doses.get(p.id) && <span className="ml-2 text-[13px] text-muted">{doses.get(p.id)!.total} dose(s) · última {dh(doses.get(p.id)!.ultima)}</span>}</span>
              {p.status === "SUSPENSA" ? <span className="text-[13px] text-muted">Suspenso: {p.motivoSuspensao}</span>
                : ativa && <span className="flex flex-wrap items-center gap-3">{pode(s.perfil, "dose:administrar") && p.tipo !== "ALTA" && <FormDose internacaoId={id} itemId={p.id} />}{pode(s.perfil, "prescricao:escrever") && <FormSuspender internacaoId={id} itemId={p.id} />}</span>}
            </li>))}
        </ul>
      </Card>
      <Card>
        <h2 className="mb-3 text-[17px] font-semibold">Evolução</h2>
        {ativa && pode(s.perfil, "evolucao:escrever") && <div className="mb-4"><FormEvolucao internacaoId={id} /></div>}
        {r.evolucoes.length === 0 && <p className="text-muted">Nenhuma evolução registrada.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {r.evolucoes.map(({ e, autor }) => (
            <li key={e.id} className="py-3"><p className="text-[13px] text-muted">{dh(e.criadoEm)} · {e.tipo === "MEDICA" ? "Médica" : "Enfermagem"} · {autor}</p><p className="mt-1 whitespace-pre-wrap">{e.texto}</p></li>))}
        </ul>
      </Card>
    </Shell>
  );
}
