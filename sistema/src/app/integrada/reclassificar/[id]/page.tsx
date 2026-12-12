import { and, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { cidadao, triagem } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { exigir } from "@/server/rbac";
import { FormReclassificar } from "./Form";

/** Reclassificar Risco (SIGSS): paciente, profissional e as cinco classes; só troca o risco. */
export default async function Reclassificar({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "prontuario:escrever");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const a = comoAtor(s);
  const [c] = await db.select({ nome: cidadao.nome }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
  if (!c) notFound();
  const [t] = await db.select({ risco: triagem.risco }).from(triagem).where(and(eq(triagem.cidadaoId, id), eq(triagem.estabelecimentoId, a.estabelecimentoId), isNull(triagem.excluidoEm))).orderBy(desc(triagem.medidaEm)).limit(1);
  return (
    <Shell titulo="Reclassificar Risco">
      <div className="janela max-w-xl">
        <div className="grid gap-3 p-3 text-[12px] sm:grid-cols-2"><div><span className="block text-muted">Usuário do Serviço</span><b>{c.nome}</b></div><div><span className="block text-muted">Profissional de Saúde</span><b>{s.nome}</b></div></div>
        <FormReclassificar id={id} atual={t?.risco ?? null} />
      </div>
    </Shell>
  );
}
