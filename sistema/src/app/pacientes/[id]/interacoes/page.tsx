import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { cidadao } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { interacoesDoCidadao, TIPOS_INTERACAO } from "@/server/interacao";
import { pode } from "@/server/rbac";
import { FormInteracao } from "./Form";

const th = "border-b border-hairline px-3 py-2";
/** Interações com o usuário do serviço (SIGSS: botão Interações): histórico com protocolo e novo registro. */
export default async function Interacoes({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lista?: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [c] = await db.select({ nome: cidadao.nome }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!c) notFound();
  const itens = await interacoesDoCidadao(db, comoAtor(s), id);
  const lista = (await searchParams).lista;
  return (
    <Shell titulo="Interações com o usuário do serviço">
      <div className="janela">
        <div className="flex flex-wrap items-center gap-4 p-3 text-[12px]"><span>Usuário do Serviço: <b>{c.nome}</b></span><Link className="ml-auto text-accent" href={`/pacientes/${id}`}>Voltar ao paciente</Link></div>
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Protocolo</th><th className={th}>Data</th><th className={th}>Tipo</th><th className={th}>Observação</th><th className={th}>Registrado por</th></tr></thead>
            <tbody>
              {itens.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">Nenhuma interação registrada</td></tr>}
              {itens.map(({ i, por }) => <tr key={i.id} className="border-b border-hairline align-top"><td className="px-1 tabular-nums">{i.protocolo}</td><td className="px-1 tabular-nums">{i.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td><td className="px-1">{TIPOS_INTERACAO[i.tipo as keyof typeof TIPOS_INTERACAO] ?? i.tipo}</td><td className="px-1">{i.observacao}</td><td className="px-1 text-muted">{por}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
      {pode(s.perfil, "cidadao:escrever") && <details open className="janela mt-3"><summary className="janela-titulo cursor-pointer">Nova interação</summary><FormInteracao cidadaoId={id} listaEsperaId={lista && /^[0-9a-f-]{36}$/i.test(lista) ? lista : undefined} /></details>}
    </Shell>
  );
}
