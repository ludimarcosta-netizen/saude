import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { rotuloCbo } from "@/lib/domain/cbo-rotulos";
import { formatarHoraNoFuso, hojeNoFuso } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chegadasDoDia } from "@/server/chegada-triagem";
import { canceladosDoDia, filaDoDia, ORDEM_RISCO, ultimoLocal } from "@/server/fila-integrada";
import { listarLocais } from "@/server/locais";
import { obterConfigMunicipio } from "@/server/municipio";
import { localAtivoDoUsuario } from "@/server/presenca";
import { pode } from "@/server/rbac";
import { BotaoChamar } from "./BotaoChamar";
import { FormConsultorio } from "./FormConsultorio";

const COR: Record<string, string> = { EMERGENCIA: "#d00000", MUITO_URGENTE: "#f59e0b", URGENTE: "#e5c100", POUCO_URGENTE: "#2f9e44", NORMAL: "#3b6fd4" };
const SIGLA: Record<string, string> = { EMERGENCIA: "EMG", MUITO_URGENTE: "M.U.", URGENTE: "URG", POUCO_URGENTE: "P.U.", NORMAL: "NOR" };
const NOME: Record<string, string> = { EMERGENCIA: "EMERGÊNCIA", MUITO_URGENTE: "MUITO URGENTE", URGENTE: "URGENTE", POUCO_URGENTE: "POUCO URGENTE", NORMAL: "NORMAL" };
const SIT = { AGUARDANDO: "AGUARDANDO", EM_ATENDIMENTO: "EM ATENDIMENTO", ATENDIDO: "ATENDIDO" } as const;
const idade = (n: string | null, dia: string) => { if (!n) return ""; const a = new Date(`${dia}T12:00:00Z`), b = new Date(`${n}T12:00:00Z`); let anos = a.getUTCFullYear() - b.getUTCFullYear(); if (a.getUTCMonth() < b.getUTCMonth() || (a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() < b.getUTCDate())) anos--; return `${anos} ano(s)`; };

export default async function Integrada({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string; mostrar?: string; faltantes?: string; cancelados?: string; cbo?: string; prof?: string }>;
}) {
  const s = await exigirSessao();
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const hora = (d: Date) => formatarHoraNoFuso(d, fuso);
  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : hojeNoFuso(fuso);
  const ator = comoAtor(s);
  const chama = pode(s.perfil, "fila:chamar");
  const [todas, ultimoLoc, localPresenca, locaisUnidade] = await Promise.all([
    filaDoDia(db, ator, dia),
    chama ? ultimoLocal(db, ator) : Promise.resolve(""),
    chama ? localAtivoDoUsuario(db, s.usuarioId, s.estabelecimentoId) : Promise.resolve(""),
    chama ? listarLocais(db, ator) : Promise.resolve([]),
  ]);
  const localPadrao = localPresenca || ultimoLoc;
  const faltantes = sp.faltantes === "1" ? (await chegadasDoDia(db, comoAtor(s), dia)).filter((c) => c.situacao === "FALTANTE") : [];
  const cancelados = sp.cancelados === "1" ? await canceladosDoDia(db, comoAtor(s), dia) : [];

  const profMap = new Map<string, string>();
  for (const l of todas) {
    if (l.profissionalDestinoId && l.profissionalDestino) {
      profMap.set(l.profissionalDestinoId, l.profissionalDestino);
    }
  }
  if (!profMap.has(s.usuarioId)) profMap.set(s.usuarioId, s.nome);
  const profissionais = [...profMap.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const profSel = sp.prof && /^[0-9a-f-]{36}$/i.test(sp.prof) ? sp.prof : "";

  const especialidades = [...new Set(todas.flatMap((l) => l.cbos))].sort();
  const cboSel = sp.cbo && /^\d{6}$/.test(sp.cbo) ? sp.cbo : "";

  const filtradasPorProf = todas.filter((l) => !profSel || l.profissionalDestinoId === profSel);
  const linhas = (sp.mostrar === "todos" ? filtradasPorProf : filtradasPorProf.filter((l) => l.situacao !== "ATENDIDO"))
    .filter((l) => !cboSel || l.cbos.includes(cboSel));
  const cont = (r: string) => filtradasPorProf.filter((l) => l.risco === r && l.situacao === "AGUARDANDO").length;
  const th = "border-b border-hairline px-3 py-2";
  return (
    <Shell titulo="Agenda De Atendimento De Consulta Integrada">
      <div className="janela">
        <form className="flex flex-wrap items-end gap-3 p-3 text-[12px]" aria-label="Filtros">
          <label>Data *<input type="date" name="dia" defaultValue={dia} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5" /></label>
          <label>
            Profissional destino
            <select name="prof" defaultValue={profSel} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5">
              <option value="">Todos</option>
              {profissionais.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </label>
          <label>Especialidade (CBO)<select name="cbo" defaultValue={cboSel} className="mt-0.5 block rounded-lg border border-hairline bg-card px-1 py-0.5"><option value="">Todas</option>{especialidades.map((c) => <option key={c} value={c}>{rotuloCbo(c) || c}</option>)}</select></label>
          <label className="flex items-center gap-1 pb-1"><input type="checkbox" name="mostrar" value="todos" defaultChecked={sp.mostrar === "todos"} />Mostrar atendidos</label>
          <label className="flex items-center gap-1 pb-1" title="Exibe quem registrou chegada e foi marcado como faltante"><input type="checkbox" name="faltantes" value="1" defaultChecked={sp.faltantes === "1"} />Mostrar faltantes</label>
          <label className="flex items-center gap-1 pb-1" title="Exibe os agendamentos do dia cancelados ou desmarcados, com o motivo"><input type="checkbox" name="cancelados" value="1" defaultChecked={sp.cancelados === "1"} />Mostrar canc./desm.</label>
          <button className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
          {profSel !== s.usuarioId ? (
            <Link href={`/integrada?dia=${dia}&prof=${s.usuarioId}`} className="rounded-lg border border-hairline bg-card px-3 py-1.5 text-[12px] font-medium text-ink transition hover:bg-surface-soft">
              Meus pacientes
            </Link>
          ) : (
            <Link href={`/integrada?dia=${dia}`} className="rounded-lg border border-hairline bg-card px-3 py-1.5 text-[12px] font-medium text-ink transition hover:bg-surface-soft">
              Todos os profissionais
            </Link>
          )}
        </form>
        <div className="flex flex-wrap gap-4 border-t border-hairline px-3 py-1.5 text-[12px] font-bold">{ORDEM_RISCO.map((r) => <span key={r} style={{ color: COR[r] }}>{NOME[r]}({cont(r)})</span>)}</div>
        {chama && <FormConsultorio localAtual={localPadrao} locais={locaisUnidade.map((x) => x.nome)} />}
        <div className="overflow-x-auto p-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Ficha</th><th className={th}>Risco</th><th className={th}>Hora</th><th className={th}>Nome do Usuário do Serviço</th><th className={th}>Profissional destino</th><th className={th}>Obs.</th><th className={th}>Preparado</th><th className={th}>Tempo de espera</th><th className={th}>Situação</th>{chama && <th className={`${th} text-center`}>Chamar</th>}<th className={`${th} text-center`}>Atender</th><th className={`${th} text-center`}>Reclassificar</th></tr></thead>
            <tbody>
              {linhas.length === 0 && faltantes.length === 0 && cancelados.length === 0 && <tr><td colSpan={chama ? 12 : 11} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {linhas.map((l) => (
                <tr key={l.cidadaoId} className="border-b border-hairline hover:bg-surface-soft/50">
                  <td className="px-1 tabular-nums">{l.ficha}</td>
                  <td className="px-1 text-center font-bold text-white" style={{ background: COR[l.risco] }}>{SIGLA[l.risco]}</td>
                  <td className="px-1 tabular-nums">{hora(l.chegada)}</td>
                  <td className="px-1"><b>{l.nome}</b>{l.urgencia && <b title="Urgência marcada ao agendar" className="ml-1 rounded bg-[#d00000] px-1 text-[10px] text-white">U</b>}<br /><span className="text-muted">{idade(l.nascimento, dia)}</span></td>
                  <td className="px-1 text-ink-secondary">{l.profissionalDestino ?? "—"}</td>
                  <td className="px-1 text-muted">{l.obs}</td>
                  <td className="px-1 tabular-nums">{hora(l.preparadoEm)}</td>
                  <td className={`px-1 tabular-nums ${l.atrasado ? "font-bold text-bad" : ""}`} title={l.esperaMin == null ? undefined : `Tempo-alvo: ${l.alvoMin === 0 ? "imediato" : `${l.alvoMin} min`}${l.atrasado ? " (excedido)" : ""}`}>{l.esperaMin == null ? "" : `${String(Math.floor(l.esperaMin / 60)).padStart(2, "0")}:${String(l.esperaMin % 60).padStart(2, "0")}`}</td>
                  <td className={`px-1 ${l.situacao === "EM_ATENDIMENTO" ? "bg-yellow-200 font-semibold" : ""}`}>{SIT[l.situacao]}</td>
                  {chama && <td className="px-1 text-center">{l.situacao !== "ATENDIDO" && <BotaoChamar key={`${l.cidadaoId}-${localPadrao}`} id={l.cidadaoId} localPadrao={localPadrao} />}</td>}
                  <td className="px-1 text-center"><Link className="text-accent" href={`/pacientes/${l.cidadaoId}`}>Atender</Link> · <a className="text-accent" href={`/imprimir/prontuario/${l.cidadaoId}`} target="_blank" rel="noreferrer">Prontuário</a></td>
                  <td className="px-1 text-center"><Link className="text-accent" href={`/integrada/reclassificar/${l.cidadaoId}`}>Reclassificar</Link></td>
                </tr>))}
              {faltantes.map((c) => (
                <tr key={c.id} className="border-b border-hairline bg-black/[.03] text-muted"><td className="px-1">—</td><td className="px-1">—</td><td className="px-1 tabular-nums">{hora(c.chegouEm)}</td><td className="px-1"><b>{c.nome}</b></td><td className="px-1">{c.profissionalDestino ?? "—"}</td><td className="px-1" /><td className="px-1" /><td className="px-1" /><td className="px-1 font-semibold">FALTANTE</td>{chama && <td className="px-1" />}<td className="px-1" /><td className="px-1" /></tr>))}
              {cancelados.map((c) => (
                <tr key={c.id} className="border-b border-hairline bg-black/[.03] text-muted"><td className="px-1">—</td><td className="px-1">—</td><td className="px-1 tabular-nums">{hora(c.inicio)}</td><td className="px-1"><b>{c.nome}</b></td><td className="px-1">{c.profissional}</td><td className="px-1">{c.motivo ?? ""}</td><td className="px-1" /><td className="px-1" /><td className="px-1 font-semibold">CANC./DESM.</td>{chama && <td className="px-1" />}<td className="px-1" /><td className="px-1" /></tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{linhas.length + faltantes.length + cancelados.length} registro(s)</p>
        </div>
      </div>
    </Shell>
  );
}
