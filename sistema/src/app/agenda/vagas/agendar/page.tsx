import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { estabelecimento, usuario } from "@/db/schema";
import { eq } from "drizzle-orm";
import { comoAtor, exigirSessao } from "@/server/auth";
import { horariosLivres, listarCotas } from "@/server/agenda";
import { exigir, pode } from "@/server/rbac";
import { FormMarcar } from "../../Formularios";

export const dynamic = "force-dynamic";
const br = (d: string) => d.split("-").reverse().join("/");
const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Marcar consulta na agenda de outra unidade (SIGSS: agendamento entre unidades): lista os horários livres do profissional no dia; a origem fica registrada e as cotas valem. */
export default async function AgendarEntreUnidades({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "agenda:ler");
  const q = await searchParams;
  const ok = /^[0-9a-f-]{36}$/.test(q.unidade ?? "") && /^[0-9a-f-]{36}$/.test(q.prof ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(q.dia ?? "");
  if (!ok) return <Shell titulo="Agendar em outra unidade"><p className="p-6 text-muted">Escolha o horário na <Link className="text-accent" href="/agenda/vagas">Agenda Integrada</Link>.</p></Shell>;
  const [[un], [pr]] = await Promise.all([db.select({ nome: estabelecimento.nome }).from(estabelecimento).where(eq(estabelecimento.id, q.unidade!)), db.select({ nome: usuario.nome }).from(usuario).where(eq(usuario.id, q.prof!))]);
  const livres = await horariosLivres(db, comoAtor(s), { estabelecimentoId: q.unidade!, profissionalId: q.prof!, dia: q.dia! });
  const cotas = (await listarCotas(db, comoAtor(s))).filter((c) => c.destinoId === q.unidade && c.ativa && c.inicio <= q.dia! && c.fim >= q.dia! && (!c.origemId || c.origemId === s.estabelecimentoId) && (!c.profissionalId || c.profissionalId === q.prof));
  const escreve = pode(s.perfil, "agenda:escrever");
  return (
    <Shell titulo="Agendar em outra unidade">
      <div className="janela"><div className="p-3 text-[14px]">
        <p><b>{un?.nome ?? "—"}</b> · {pr?.nome ?? "—"} · {br(q.dia!)} · <Link className="text-accent" href="/agenda/vagas">voltar à Agenda Integrada</Link></p>
        {cotas.length > 0 && <ul className="mt-2 text-[13px]">{cotas.map((c) => <li key={c.id} className={c.saldo <= 0 ? "text-bad" : "text-muted"}>Cota {br(c.inicio)} a {br(c.fim)}: {c.usado} de {c.quantidade} usadas ({c.saldo > 0 ? `${c.saldo} restantes` : c.bloqueia ? "esgotada: não agenda" : "esgotada: só avisa"})</li>)}</ul>}
        {livres.length === 0 ? <p className="py-6 text-center text-muted">Nenhum horário livre neste dia.</p> : (
          <ul className="mt-3 divide-y divide-hairline">{livres.map((h) => <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5"><span><b className="tabular-nums">{hora(h.inicio)}</b> <span className="text-muted">{h.duracaoMin} min</span></span>{escreve && <FormMarcar horarioId={h.id} />}</li>)}</ul>)}
      </div></div>
    </Shell>
  );
}
