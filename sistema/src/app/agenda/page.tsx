import { eq } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Acao, Card, Shell } from "@/components/Shell";
import { btnPrimary, btnSm, inputCls, labelCls, selectCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { filtrarEOrdenar, ORDENS } from "@/lib/domain/agenda-filtros";
import { formatarHoraNoFuso, hojeNoFuso } from "@/lib/domain/data-hora";
import { diaDoAgendamentoPorNumero, listarDia, MODELOS_MDC } from "@/server/agenda";
import { comoAtor, exigirSessao } from "@/server/auth";
import { obterConfigMunicipio } from "@/server/municipio";
import { pode } from "@/server/rbac";
import { situacao, transferir } from "./actions";
import { FormBloqueio, FormGerar, FormMarcar } from "./Formularios";
import { GradeAgenda, type LinhaAgenda } from "./GradeAgenda";

const HH = /^\d{2}:\d{2}$/;
const LISTAR: Record<string, string> = {
  TODOS: "Todo Agendamento",
  AGENDADO: "Aguardando chegada",
  CHEGOU: "Chegou",
  CONSULTADO: "Consultado",
  FALTOU: "Faltante",
};
const RISCOS: [string, string, string][] = [
  ["EMERGENCIA", "EMERGÊNCIA", "#dc2626"],
  ["MUITO_URGENTE", "MUITO URGENTE", "#d97706"],
  ["URGENTE", "URGENTE", "#ca8a04"],
  ["POUCO_URGENTE", "POUCO URGENTE", "#15803d"],
  ["NORMAL", "NORMAL", "#0284c7"],
];

export default async function Agenda({
  searchParams,
}: {
  searchParams: Promise<{
    dia?: string;
    prof?: string;
    de?: string;
    ate?: string;
    listar?: string;
    idadeMin?: string;
    idadeMax?: string;
    sexo?: string;
    ordem?: string;
    numero?: string;
  }>;
}) {
  const s = await exigirSessao();
  const [sp, cfg, unRows] = await Promise.all([
    searchParams,
    obterConfigMunicipio(db),
    db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, s.estabelecimentoId)),
  ]);
  const fuso = cfg.fusoHorario;
  const hoje = hojeNoFuso(fuso);
  const [unidade] = unRows;

  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : hoje;
  const de = sp.de && HH.test(sp.de) ? sp.de : "00:00";
  const ate = sp.ate && HH.test(sp.ate) ? sp.ate : "23:59";
  const listar = sp.listar && LISTAR[sp.listar] ? sp.listar : "TODOS";

  const todos = await listarDia(db, comoAtor(s), dia);
  const profissionais = [...new Map(todos.map((x) => [x.h.profissionalId, x.profissional])).entries()];
  const prof = sp.prof && profissionais.some(([id]) => id === sp.prof) ? sp.prof : "";
  const noFiltro = todos.filter(
    (x) => (!prof || x.h.profissionalId === prof) && formatarHoraNoFuso(x.h.inicio, fuso) >= de && formatarHoraNoFuso(x.h.inicio, fuso) <= ate,
  );
  const todosAg = noFiltro.flatMap((x) => [...(x.agendamento ? [x.agendamento] : []), ...x.encaixes].map((a) => ({ x, a })));
  const marcados = todosAg.filter(({ a }) => listar === "TODOS" || a.a.status === listar).map(({ x, a }) => ({ ...x, agendamento: a }));
  const livres = noFiltro.filter((x) => !x.agendamento && !x.h.bloqueado);
  const bloqueados = noFiltro.filter((x) => x.h.bloqueado && !x.agendamento);
  const contagem = (r: string) => todosAg.filter(({ a }) => a.a.risco === r && a.a.status === "CHEGOU").length;

  const linhasTodas: LinhaAgenda[] = marcados.map((x) => ({
    id: x.agendamento!.a.id,
    cidadaoId: x.agendamento!.a.cidadaoId,
    hora: formatarHoraNoFuso(x.h.inicio, fuso),
    especializada: x.h.especializada,
    ficha: x.agendamento!.a.ficha,
    numero: x.agendamento!.a.numero,
    nome: x.agendamento!.nome,
    profissional: x.profissional,
    status: x.agendamento!.a.status,
    risco: x.agendamento!.a.risco,
    preparado: x.agendamento!.preparado,
    urgencia: x.agendamento!.a.urgencia,
    demandaImediata: x.agendamento!.a.demandaImediata,
    encaixe: x.agendamento!.a.encaixe,
    observacao: x.agendamento!.a.observacao,
    nascimento: x.agendamento!.nascimento,
    sexo: x.agendamento!.sexo,
  }));

  const nConsulta = /^\d{1,12}$/.test(sp.numero ?? "") ? Number(sp.numero) : null;
  if (nConsulta) {
    const diaDoNumero = await diaDoAgendamentoPorNumero(db, comoAtor(s), nConsulta);
    if (diaDoNumero && diaDoNumero !== dia) redirect(`/agenda?dia=${diaDoNumero}&numero=${nConsulta}`);
  }
  const linhas = filtrarEOrdenar(nConsulta ? linhasTodas.filter((l) => l.numero === nConsulta) : linhasTodas, dia, sp);
  const escreve = pode(s.perfil, "agenda:escrever");

  const diaAnterior = new Date(new Date(`${dia}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
  const proximoDia = new Date(new Date(`${dia}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);

  return (
    <Shell
      titulo="Agenda de Atendimento de Consulta"
      subtitulo={unidade ? `${unidade.cnes} — ${unidade.nome}` : undefined}
      acoes={
        <div className="flex flex-wrap items-center gap-2">
          <Link className={btnSm} href="/agenda/vagas">
            Agenda Integrada
          </Link>
          <Link className={btnSm} href="/agenda/cotas">
            Cotas
          </Link>
          <Link className={btnSm} href={`/agenda?dia=${diaAnterior}`}>
            ◀ Anterior
          </Link>
          <Link className={btnSm} href="/agenda">
            Hoje
          </Link>
          <Link className={btnSm} href={`/agenda?dia=${proximoDia}`}>
            Próximo ▶
          </Link>
        </div>
      }
    >
      <Card className="mb-5">
        <form className="mb-4 grid gap-3 sm:grid-cols-6" aria-label="Filtros da agenda">
          <label className={labelCls}>
            Data
            <input type="date" name="dia" defaultValue={dia} className={inputCls} />
          </label>
          <label className={labelCls}>
            Hora inicial
            <input type="time" name="de" defaultValue={de} className={inputCls} />
          </label>
          <label className={labelCls}>
            Hora final
            <input type="time" name="ate" defaultValue={ate} className={inputCls} />
          </label>
          <label className={labelCls}>
            Situação
            <select name="listar" defaultValue={listar} className={selectCls}>
              {Object.entries(LISTAR).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className={`${labelCls} sm:col-span-2`}>
            Profissional
            <select name="prof" defaultValue={prof} className={selectCls}>
              <option value="">Todos os profissionais</option>
              {profissionais.map(([id, nome]) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            Idade mínima
            <input name="idadeMin" type="number" min={0} max={130} defaultValue={sp.idadeMin ?? ""} className={inputCls} />
          </label>
          <label className={labelCls}>
            Idade máxima
            <input name="idadeMax" type="number" min={0} max={130} defaultValue={sp.idadeMax ?? ""} className={inputCls} />
          </label>
          <label className={labelCls}>
            Sexo
            <select name="sexo" defaultValue={sp.sexo ?? ""} className={selectCls}>
              <option value="">Ambos</option>
              <option value="M">Masculino</option>
              <option value="F">Feminino</option>
            </select>
          </label>
          <label className={labelCls}>
            Ordenar por
            <select name="ordem" defaultValue={sp.ordem ?? "HORA"} className={selectCls}>
              {Object.entries(ORDENS).map(([k2, v]) => (
                <option key={k2} value={k2}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className={labelCls}>
            Nº da consulta
            <input name="numero" inputMode="numeric" defaultValue={sp.numero ?? ""} className={`${inputCls} font-mono`} />
          </label>
          <div className="flex items-end">
            <button className={`${btnPrimary} w-full`}>Buscar</button>
          </div>
        </form>

        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-hairline bg-surface-soft/60 px-3.5 py-2.5 text-[12px] font-semibold" aria-label="Aguardando por risco">
          <span className="text-muted">Aguardando (chegou):</span>
          {RISCOS.map(([k, nome, cor]) => (
            <span key={k} className="inline-flex items-center gap-1.5" style={{ color: cor }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: cor }} />
              {nome} ({contagem(k)})
            </span>
          ))}
          {prof && (
            <details className="relative ml-auto">
              <summary className={`${btnSm} cursor-pointer list-none`}>MDC ▾</summary>
              <ul className="absolute right-0 z-20 mt-1 w-56 rounded-xl border border-hairline bg-card py-1 shadow-lg">
                {(["1", "2", "3", "branco"] as const).map((m) => (
                  <li key={m}>
                    <a
                      className="block px-3 py-1.5 text-[12px] font-normal text-ink hover:bg-surface-soft"
                      target="_blank"
                      rel="noreferrer"
                      href={`/imprimir/mdc?${new URLSearchParams({ dia, prof, modelo: m, de, ate })}`}
                    >
                      {MODELOS_MDC[m]}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <GradeAgenda linhas={linhas} podeEscrever={escreve} situacao={situacao} />
      </Card>

      {escreve && (
        <Acao titulo={`Marcar consulta nos horários livres (${livres.length}) · transferir · gerar ou bloquear horários`}>
          <div className="space-y-6 text-[13px]">
            <FormGerar dia={dia} />
            <div className="rounded-xl border border-hairline bg-surface-soft/50 p-4">
              <p className="mb-3 text-[13px] font-semibold text-ink">Bloquear ou liberar horários do dia</p>
              <FormBloqueio dia={dia} profissionais={profissionais.map(([id, nome]) => [id, nome] as [string, string])} />
              {bloqueados.length > 0 && (
                <p className="mt-2 text-[12px] text-muted">
                  {bloqueados.length} horário(s) bloqueado(s) neste filtro: {[...new Set(bloqueados.map((b) => b.h.motivoBloqueio ?? "sem motivo"))].join("; ")}.
                </p>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-ink">Horários livres</h3>
              {livres.length === 0 ? (
                <p className="text-[13px] text-muted">Nenhum horário livre neste filtro.</p>
              ) : (
                <ul className="divide-y divide-hairline">
                  {livres.map(({ h, profissional }) => (
                    <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <b className="font-mono tabular-nums">{formatarHoraNoFuso(h.inicio, fuso)}</b>{" "}
                        <span className="text-muted">
                          {profissional} · {h.duracaoMin} min
                        </span>
                      </span>
                      <FormMarcar horarioId={h.id} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {noFiltro.some((x) => x.agendamento) && (
              <details className="rounded-xl border border-hairline bg-surface-soft/40 p-3.5">
                <summary className="cursor-pointer font-semibold text-ink">Encaixe em horário ocupado (além da vaga)</summary>
                <ul className="mt-2 divide-y divide-hairline">
                  {noFiltro
                    .filter((x) => x.agendamento)
                    .map(({ h, profissional, agendamento: ag }) => (
                      <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span>
                          <b className="font-mono tabular-nums">{formatarHoraNoFuso(h.inicio, fuso)}</b>{" "}
                          <span className="text-muted">
                            {profissional} · ocupado por {ag!.nome}
                          </span>
                        </span>
                        <FormMarcar horarioId={h.id} encaixe />
                      </li>
                    ))}
                </ul>
              </details>
            )}
            {marcados.some((x) => x.agendamento?.a.status === "AGENDADO") && livres.length > 0 && (
              <div>
                <p className="mb-2 font-semibold text-ink">Transferir agendamento para outro horário</p>
                <ul className="space-y-2">
                  {marcados
                    .filter((x) => x.agendamento?.a.status === "AGENDADO")
                    .map((x) => (
                      <li key={x.agendamento!.a.id}>
                        <form action={transferir} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="id" value={x.agendamento!.a.id} />
                          <span className="min-w-48">
                            {formatarHoraNoFuso(x.h.inicio, fuso)} · {x.agendamento!.nome}
                          </span>
                          <select name="novoHorarioId" aria-label="Transferir para" className={`${selectCls} !mt-0 !w-64 !py-1.5 !text-[12px]`}>
                            {livres.map((l) => (
                              <option key={l.h.id} value={l.h.id}>
                                {formatarHoraNoFuso(l.h.inicio, fuso)} · {l.profissional}
                              </option>
                            ))}
                          </select>
                          <button className={btnSm}>Transferir</button>
                        </form>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </Acao>
      )}
    </Shell>
  );
}
