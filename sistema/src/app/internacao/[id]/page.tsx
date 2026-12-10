import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { prontuarioDaInternacao } from "@/server/hospitalar";
import { pode } from "@/server/rbac";
import { FormEvolucao, FormPrescricao, FormSuspender } from "./Formularios";

const dh = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

export default async function Prontuario({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await exigirSessao();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const r = await prontuarioDaInternacao(db, comoAtor(s), id).catch(() => null);
  if (!r) notFound();
  const ativa = r.internacao.status === "INTERNADO";
  return (
    <Shell titulo={r.paciente}>
      <p className="mb-4 text-[14px] text-muted"><Link href="/internacao" className="text-accent">← Mapa de leitos</Link> · {ativa ? "Internado" : "Alta"} desde {dh(r.internacao.admitidoEm)} · CID {r.internacao.cidPrincipal}</p>
      <Card className="mb-6">
        <h2 className="mb-3 text-[17px] font-semibold">Prescrição</h2>
        {ativa && pode(s.perfil, "prescricao:escrever") && <div className="mb-4"><FormPrescricao internacaoId={id} /></div>}
        {r.prescricao.length === 0 && <p className="text-muted">Nenhum item prescrito.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {r.prescricao.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className={p.status === "SUSPENSA" ? "text-muted line-through" : ""}><span className="font-medium">{p.descricao}</span> · {p.dose} · {p.via} · {p.frequencia}</span>
              {p.status === "SUSPENSA" ? <span className="text-[13px] text-muted">Suspenso: {p.motivoSuspensao}</span>
                : ativa && pode(s.perfil, "prescricao:escrever") && <FormSuspender internacaoId={id} itemId={p.id} />}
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
