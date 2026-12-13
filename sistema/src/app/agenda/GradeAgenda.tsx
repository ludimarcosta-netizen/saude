"use client";
import Link from "next/link";
import { useState } from "react";

export type LinhaAgenda = { id: string; cidadaoId: string; hora: string; nome: string; profissional: string; status: string; risco: string | null; preparado: boolean; urgencia: boolean; especializada: boolean; ficha: number | null; numero: number; demandaImediata: boolean; encaixe: boolean; observacao: string | null; nascimento: string; sexo: string };
const COR: Record<string, string> = { EMERGENCIA: "#d00000", MUITO_URGENTE: "#f59e0b", URGENTE: "#e5c100", POUCO_URGENTE: "#2f9e44", NORMAL: "#3b6fd4" };
const RISCOS = [["EMERGENCIA", "Emergência"], ["MUITO_URGENTE", "Muito urgente"], ["URGENTE", "Urgente"], ["POUCO_URGENTE", "Pouco urgente"], ["NORMAL", "Normal"]] as const;
const btn = "flex w-full items-center gap-2 border border-[#9fb6cc] bg-gradient-to-b from-white to-[#dde8f3] px-2 py-1.5 text-left text-[12px] hover:from-[#eef5fb] disabled:opacity-40";

/** Grade e botões da "Agenda de Atendimento de Consulta": marca-se a linha e age-se pelos botões da direita, como no SIGSS. */
export function GradeAgenda({ linhas, podeEscrever, situacao }: { linhas: LinhaAgenda[]; podeEscrever: boolean; situacao: (fd: FormData) => Promise<void> }) {
  const [marcados, setMarcados] = useState<string[]>([]);
  const [risco, setRisco] = useState("NORMAL");
  const sel = marcados.length === 1 ? marcados[0] : null; // as ações de situação valem para uma linha; o Imp. FAAs aceita várias
  const atual = linhas.find((l) => l.id === sel) ?? null;
  const alterna = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  return (
    <div className="flex gap-2">
      <div className="min-w-0 flex-1 border border-[#9fb6cc] bg-white">
        <table className="w-full border-collapse text-[12px]">
          <thead><tr className="bg-gradient-to-b from-[#f4f8fc] to-[#d5e2ef] text-left"><th className="w-6 border border-[#b9cadb] px-1" /><th className="border border-[#b9cadb] px-1" title="Ordem do agendamento na agenda do profissional no dia">Ficha</th><th className="border border-[#b9cadb] px-1">Risco</th><th className="border border-[#b9cadb] px-1">Hora</th><th className="border border-[#b9cadb] px-1">Nome do Usuário do Serviço</th><th className="border border-[#b9cadb] px-1">Profissional</th><th className="border border-[#b9cadb] px-1 text-center">Preparado</th><th className="border border-[#b9cadb] px-1 text-center">Consultado</th><th className="border border-[#b9cadb] px-1">Situação</th></tr></thead>
          <tbody>
            {linhas.length === 0 && <tr><td colSpan={9} className="px-3 py-10 text-center text-muted">Nenhum registro</td></tr>}
            {linhas.map((l) => (
              <tr key={l.id} onClick={() => alterna(l.id)} className={`cursor-pointer border-b border-[#dfe8f1] ${marcados.includes(l.id) ? "bg-[#cfe3f7]" : "hover:bg-[#f2f7fc]"}`}>
                <td className="px-1 text-center"><input type="checkbox" checked={marcados.includes(l.id)} onChange={() => alterna(l.id)} onClick={(e) => e.stopPropagation()} aria-label={`Selecionar ${l.nome}`} /></td>
                <td className="px-1 text-center tabular-nums" title={l.numero ? `Consulta nº ${l.numero}` : undefined}>{l.ficha ?? ""}</td>
                <td className="px-1">{l.risco ? <span title={l.risco} className="inline-block h-3 w-3 rounded-full" style={{ background: COR[l.risco] }} /> : null}</td>
                <td className="px-1 tabular-nums">{l.hora}</td>
                <td className="px-1 font-medium">{l.nome}{l.urgencia && <b title="Urgência" className="ml-1 rounded bg-[#d00000] px-1 text-[10px] text-white">U</b>}{l.especializada && <b title="Atendimento especializado" className="ml-1 rounded bg-[#008000] px-1 text-[10px] text-white">E</b>}{l.demandaImediata && <b title="Demanda imediata" className="ml-1 rounded bg-[#f59e0b] px-1 text-[10px] text-white">DI</b>}{l.encaixe && <b title="Encaixe (além da vaga)" className="ml-1 rounded bg-[#3b6fd4] px-1 text-[10px] text-white">E</b>}{l.observacao && <span title={l.observacao} className="ml-1 text-muted">✎</span>}</td>
                <td className="px-1 text-muted">{l.profissional}</td>
                <td className="px-1 text-center">{l.preparado ? "✔" : ""}</td>
                <td className="px-1 text-center">{l.status === "CONSULTADO" ? "✔" : ""}</td>
                <td className="px-1">{({ AGENDADO: "Agendado", CHEGOU: "Chegou", CONSULTADO: "Consultado", FALTOU: "Faltante" } as Record<string, string>)[l.status] ?? l.status}</td>
              </tr>))}
          </tbody>
        </table>
        <p className="border-t border-[#b9cadb] bg-[#eef3f8] px-2 py-1 text-right text-[11px] text-muted">{linhas.length === 0 ? "Nenhum registro" : `${linhas.length} registro(s)`}</p>
      </div>
      <form action={situacao} className="w-36 shrink-0 space-y-1.5">
        <input type="hidden" name="id" value={sel ?? ""} />
        {atual && atual.status === "AGENDADO" && podeEscrever && (
          <select name="risco" value={risco} onChange={(e) => setRisco(e.target.value)} aria-label="Risco" className="w-full border border-[#9fb6cc] bg-white px-1 py-1 text-[12px]">{RISCOS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>)}
        <button name="acao" value="CHEGOU" disabled={!atual || atual.status !== "AGENDADO" || !podeEscrever} className={btn}><span className="text-ok">✔</span>Chegou?</button>
        {atual && ["AGENDADO", "CHEGOU"].includes(atual.status) && podeEscrever && <input name="motivo" maxLength={120} placeholder="Motivo (desmarcar)" aria-label="Motivo do cancelamento" className="w-full border border-[#9fb6cc] bg-white px-1 py-1 text-[12px]" />}
        <button name="acao" value="DESMARCAR" disabled={!atual || !["AGENDADO", "CHEGOU"].includes(atual.status) || !podeEscrever} className={btn}><span className="text-bad">✖</span>Desmarcar</button>
        <button name="acao" value="FALTOU" disabled={!atual || !["AGENDADO", "CHEGOU"].includes(atual.status) || !podeEscrever} className={btn}><span>⊘</span>Faltante</button>
        {marcados.length > 0 ? <a href={`/imprimir/faa?ids=${marcados.join(",")}`} target="_blank" rel="noreferrer" className={`${btn} justify-start`}><span>🖨</span>Imp. FAAs{marcados.length > 1 ? ` (${marcados.length})` : ""}</a> : <span className={`${btn} opacity-40`}><span>🖨</span>Imp. FAAs</span>}
        {atual ? <Link href={`/pacientes/${atual.cidadaoId}`} className={`${btn} justify-start`}><span>🩺</span>Atendimento</Link> : <span className={`${btn} opacity-40`}><span>🩺</span>Atendimento</span>}
        {atual ? <Link href={`/pacientes/${atual.cidadaoId}/interacoes`} className={`${btn} justify-start`}><span>▤</span>Interações</Link> : <span className={`${btn} opacity-40`}><span>▤</span>Interações</span>}
        {atual ? <Link href={`/pacientes/${atual.cidadaoId}/curvas`} className={`${btn} justify-start leading-tight`}><span>📈</span>Curvas de crescimento</Link> : <span className={`${btn} leading-tight opacity-40`}><span>📈</span>Curvas de crescimento</span>}
        {atual ? <Link href={`/regulacao`} className={`${btn} justify-start`}><span className="text-bad">✚</span>Regulação</Link> : <span className={`${btn} opacity-40`}><span>✚</span>Regulação</span>}
        {atual ? <Link href={`/territorio`} className={`${btn} justify-start`}><span>⌂</span>Imóvel</Link> : <span className={`${btn} opacity-40`}><span>⌂</span>Imóvel</span>}
      </form>
    </div>
  );
}
