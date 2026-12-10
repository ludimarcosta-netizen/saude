import { and, eq, isNull } from "drizzle-orm";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { salaCirurgica } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { mapaCirurgico } from "@/server/cirurgia";
import { exigir, pode } from "@/server/rbac";
import { Acao, FormAgendar, FormSala } from "./Formularios";

const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const ROT: Record<string, string> = { AGENDADA: "Agendada", EM_ANDAMENTO: "Em andamento", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" };

export default async function Cirurgia({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "cirurgia:ler");
  const a = comoAtor(s);
  const q = (await searchParams).dia;
  const dia = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : hoje();
  const [mapa, salas] = await Promise.all([mapaCirurgico(db, a, dia), db.select().from(salaCirurgica).where(and(eq(salaCirurgica.estabelecimentoId, a.estabelecimentoId), eq(salaCirurgica.ativa, true), isNull(salaCirurgica.excluidoEm)))]);
  const opera = pode(s.perfil, "cirurgia:operar"), agenda = pode(s.perfil, "cirurgia:agendar");
  return (
    <Shell titulo="Centro cirúrgico">
      {agenda && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Agendar cirurgia</h2><FormAgendar salas={salas.map((x) => ({ id: x.id, rotulo: `${x.codigo} · ${x.nome}` }))} />
        <details className="mt-4"><summary className="cursor-pointer text-[14px] text-muted">Cadastrar sala</summary><div className="mt-3"><FormSala /></div></details></Card>}
      <Card>
        <form className="mb-3 flex items-end gap-3"><label className="text-[13px] text-muted">Dia<input type="date" name="dia" defaultValue={dia} className="mt-1 block rounded-xl bg-black/[.06] px-3 py-2 text-[15px] text-ink outline-none" /></label>
          <button className="rounded-full bg-black/[.06] px-5 py-2.5 text-[14px]">Ver</button></form>
        {mapa.length === 0 && <p className="text-muted">Nenhuma cirurgia neste dia.</p>}
        <ul className="divide-y divide-hairline text-[14px]">
          {mapa.map(({ c, sala, paciente }) => (
            <li key={c.id} className="space-y-2 py-3">
              <div><span className="font-medium">{hora(c.inicioPrevisto)}</span> · {sala} · {paciente} · <span className="text-muted">{c.procedimento} · {c.anestesia} · {c.duracaoMin} min · {ROT[c.status]}</span></div>
              {opera && (c.status === "AGENDADA" || c.status === "EM_ANDAMENTO") && (
                <div className="flex flex-wrap items-center gap-2">
                  {!c.checklistEntrada && <Acao id={c.id} acao="entrada" rotulo="Checklist: entrada" />}
                  {!c.checklistPausa && <Acao id={c.id} acao="pausa" rotulo="Checklist: pausa cirúrgica" />}
                  {!c.checklistSaida && <Acao id={c.id} acao="saida" rotulo="Checklist: saída" />}
                  {c.status === "AGENDADA" && <Acao id={c.id} acao="iniciar" rotulo="Iniciar" />}
                  {c.status === "EM_ANDAMENTO" && <Acao id={c.id} acao="concluir" rotulo="Concluir" />}
                  {agenda && c.status === "AGENDADA" && <Acao id={c.id} acao="cancelar" rotulo="Cancelar" motivo />}
                </div>)}
            </li>))}
        </ul>
      </Card>
    </Shell>
  );
}
