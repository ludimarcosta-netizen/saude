import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { cidadao, envioIntegracao, vacinacao } from "@/db/schema";
import { exigirSessao } from "@/server/auth";
import { exigir, pode } from "@/server/rbac";
import { excluir } from "../actions";
import { historico } from "@/server/prontuario";
import { comoAtor } from "@/server/auth";
import { FormAtendimento, FormVacina } from "../Formularios";

export default async function Paciente({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "cidadao:ler");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p] = await db.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!p) notFound();
  const doses = await db
    .select({ d: vacinacao, status: envioIntegracao.status, protocolo: envioIntegracao.protocolo })
    .from(vacinacao)
    .leftJoin(envioIntegracao, sql`${envioIntegracao.referencia} = ${vacinacao.id}::text`)
    .where(and(eq(vacinacao.cidadaoId, id), isNull(vacinacao.excluidoEm)))
    .orderBy(desc(vacinacao.aplicadaEm));
  const atend = pode(s.perfil, "prontuario:ler") ? await historico(db, comoAtor(s), id) : null;
  return (
    <Shell titulo={p.nome}>
      <Card className="mb-6">
        <dl className="grid gap-2 text-[15px] sm:grid-cols-2">
          <div><dt className="text-muted">Nascimento</dt><dd>{p.nascimento}</dd></div>
          <div><dt className="text-muted">Mãe</dt><dd>{p.nomeMae ?? "—"}</dd></div>
          <div><dt className="text-muted">CNS</dt><dd>{p.cns ?? "—"}</dd></div>
          <div><dt className="text-muted">CPF</dt><dd>{p.cpf ?? "—"}</dd></div>
        </dl>
        {pode(s.perfil, "cidadao:excluir") && (
          <form action={excluir} className="mt-4"><input type="hidden" name="id" value={p.id} />
            <button className="text-[14px] text-bad hover:underline">Inativar cadastro (exclusão lógica)</button></form>)}
      </Card>
      <Card className="mb-6">
        <h2 className="mb-3 text-[21px] font-semibold">Vacinação</h2>
        {doses.length === 0 ? <p className="text-muted">Nenhuma dose registrada.</p> : (
          <ul className="divide-y divide-hairline">
            {doses.map(({ d, status, protocolo }) => (
              <li key={d.id} className="flex justify-between py-2 text-[15px]">
                <span>{d.imunobiologico} · dose {d.dose} · lote {d.lote} · {d.aplicadaEm}</span>
                <span className="text-muted">RNDS: {status ?? "—"}{protocolo ? ` (${protocolo})` : ""}</span></li>))}
          </ul>)}
      </Card>
      {atend && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[21px] font-semibold">Atendimentos</h2>
          {atend.length === 0 ? <p className="text-muted">Nenhum atendimento registrado.</p> : (
            <ul className="divide-y divide-hairline">
              {atend.map(({ a, profissional }) => (
                <li key={a.id} className="space-y-1 py-3 text-[15px]">
                  <div className="flex justify-between text-[13px] text-muted"><span>{a.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {profissional}{a.cid10 ? ` · ${a.cid10}` : ""}</span><span>{a.status}</span></div>
                  {([["S", a.subjetivo], ["O", a.objetivo], ["A", a.avaliacao], ["P", a.plano]] as const).filter(([, t]) => t).map(([k, t]) => (
                    <p key={k}><b className="mr-2 text-muted">{k}</b>{t}</p>))}
                </li>))}
            </ul>)}
        </Card>)}
      {pode(s.perfil, "prontuario:escrever") && (<Card className="mb-6"><h2 className="mb-4 text-[21px] font-semibold">Novo atendimento</h2><FormAtendimento cidadaoId={p.id} /></Card>)}
      {pode(s.perfil, "vacina:registrar") && (<Card><h2 className="mb-4 text-[21px] font-semibold">Registrar dose</h2><FormVacina cidadaoId={p.id} /></Card>)}
    </Shell>
  );
}
