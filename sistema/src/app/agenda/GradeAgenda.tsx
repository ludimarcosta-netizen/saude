"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, btnSm, EmptyState, inputCls, selectCls } from "@/components/ui/primitives";

export type LinhaAgenda = {
  id: string;
  cidadaoId: string;
  hora: string;
  nome: string;
  profissional: string;
  status: string;
  risco: string | null;
  preparado: boolean;
  urgencia: boolean;
  especializada: boolean;
  odonto?: boolean;
  ficha: number | null;
  numero: number;
  demandaImediata: boolean;
  encaixe: boolean;
  observacao: string | null;
  nascimento: string;
  sexo: string;
};

const COR: Record<string, string> = {
  EMERGENCIA: "#dc2626",
  MUITO_URGENTE: "#d97706",
  URGENTE: "#ca8a04",
  POUCO_URGENTE: "#15803d",
  NORMAL: "#0284c7",
};
const RISCOS = [
  ["EMERGENCIA", "Emergência"],
  ["MUITO_URGENTE", "Muito urgente"],
  ["URGENTE", "Urgente"],
  ["POUCO_URGENTE", "Pouco urgente"],
  ["NORMAL", "Normal"],
] as const;

const ROT_STATUS: Record<string, { rotulo: string; variant: "neutral" | "accent" | "warn" | "ok" | "bad" }> = {
  AGENDADO: { rotulo: "Agendado", variant: "accent" },
  CHEGOU: { rotulo: "Chegou", variant: "warn" },
  CONSULTADO: { rotulo: "Consultado", variant: "ok" },
  FALTOU: { rotulo: "Faltante", variant: "bad" },
};

export function GradeAgenda({
  linhas,
  podeEscrever,
  situacao,
}: {
  linhas: LinhaAgenda[];
  podeEscrever: boolean;
  situacao: (fd: FormData) => Promise<void>;
}) {
  const [marcados, setMarcados] = useState<string[]>([]);
  const [risco, setRisco] = useState("NORMAL");
  const sel = marcados.length === 1 ? marcados[0] : null;
  const atual = linhas.find((l) => l.id === sel) ?? null;
  const alterna = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));

  const acaoBtn = `${btnSm} w-full justify-start py-1.5 text-left`;

  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-hairline bg-card">
        {linhas.length === 0 ? (
          <EmptyState titulo="Nenhum agendamento para os filtros selecionados" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                  <th className="w-8 px-3 py-2.5" />
                  <th className="px-2.5 py-2.5" title="Ordem do agendamento no dia">
                    Ficha
                  </th>
                  <th className="px-2.5 py-2.5">Risco</th>
                  <th className="px-2.5 py-2.5">Hora</th>
                  <th className="px-3 py-2.5">Paciente</th>
                  <th className="px-3 py-2.5">Profissional</th>
                  <th className="px-2.5 py-2.5 text-center">Preparado</th>
                  <th className="px-2.5 py-2.5 text-center">Consultado</th>
                  <th className="px-3 py-2.5">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {linhas.map((l) => {
                  const selecionado = marcados.includes(l.id);
                  const st = ROT_STATUS[l.status] ?? { rotulo: l.status, variant: "neutral" as const };
                  return (
                    <tr
                      key={l.id}
                      onClick={() => alterna(l.id)}
                      className={`cursor-pointer transition ${selecionado ? "bg-accent-soft/70" : "hover:bg-surface-soft/50"}`}
                    >
                      <td className="px-3 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={selecionado}
                          onChange={() => alterna(l.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Selecionar ${l.nome}`}
                        />
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[12px] tabular-nums text-muted" title={l.numero ? `Consulta nº ${l.numero}` : undefined}>
                        {l.ficha ?? "—"}
                      </td>
                      <td className="px-2.5 py-2">
                        {l.risco ? (
                          <span title={l.risco} className="inline-block h-3 w-3 rounded-full" style={{ background: COR[l.risco] }} />
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[12px] tabular-nums">{l.hora}</td>
                      <td className="px-3 py-2 font-medium text-ink">
                        <span>{l.nome}</span>
                        {l.urgencia && (
                          <Badge variant="bad" className="ml-1.5 !px-1.5 !py-0 !text-[10px]">
                            Urgência
                          </Badge>
                        )}
                        {l.especializada && (
                          <Badge variant="ok" className="ml-1.5 !px-1.5 !py-0 !text-[10px]">
                            Especializada
                          </Badge>
                        )}
                        {l.odonto && (
                          <Badge variant="accent" className="ml-1.5 !px-1.5 !py-0 !text-[10px]">
                            Odonto
                          </Badge>
                        )}
                        {l.demandaImediata && (
                          <Badge variant="warn" className="ml-1.5 !px-1.5 !py-0 !text-[10px]">
                            Dem. Imediata
                          </Badge>
                        )}
                        {l.encaixe && (
                          <Badge variant="accent" className="ml-1.5 !px-1.5 !py-0 !text-[10px]">
                            Encaixe
                          </Badge>
                        )}
                        {l.observacao && (
                          <span title={l.observacao} className="ml-1.5 text-muted">
                            ✎
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted">{l.profissional}</td>
                      <td className="px-2.5 py-2 text-center">{l.preparado ? "✔" : "—"}</td>
                      <td className="px-2.5 py-2 text-center">{l.status === "CONSULTADO" ? "✔" : "—"}</td>
                      <td className="px-3 py-2">
                        <Badge variant={st.variant}>{st.rotulo}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-hairline bg-surface-soft/50 px-3 py-2 text-right text-[12px] text-muted">
          {linhas.length === 0 ? "Nenhum registro" : `${linhas.length} registro(s)`}
        </p>
      </div>

      <form action={situacao} className="w-full shrink-0 space-y-2 rounded-xl border border-hairline bg-card p-3 lg:w-48">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Ações da linha</p>
        <input type="hidden" name="id" value={sel ?? ""} />
        {atual && atual.status === "AGENDADO" && podeEscrever && (
          <select name="risco" value={risco} onChange={(e) => setRisco(e.target.value)} aria-label="Risco" className={`${selectCls} !mt-0 !py-1.5 !text-[12px]`}>
            {RISCOS.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        )}
        <button name="acao" value="CHEGOU" disabled={!atual || atual.status !== "AGENDADO" || !podeEscrever} className={acaoBtn}>
          <span className="text-ok">✔</span> Chegou
        </button>
        {atual && ["AGENDADO", "CHEGOU"].includes(atual.status) && podeEscrever && (
          <input
            name="motivo"
            maxLength={120}
            placeholder="Motivo (desmarcar)"
            aria-label="Motivo do cancelamento"
            className={`${inputCls} !mt-0 !py-1.5 !text-[12px]`}
          />
        )}
        <button name="acao" value="DESMARCAR" disabled={!atual || !["AGENDADO", "CHEGOU"].includes(atual.status) || !podeEscrever} className={acaoBtn}>
          <span className="text-bad">✖</span> Desmarcar
        </button>
        <button name="acao" value="FALTOU" disabled={!atual || !["AGENDADO", "CHEGOU"].includes(atual.status) || !podeEscrever} className={acaoBtn}>
          <span>⊘</span> Faltante
        </button>
        <hr className="border-hairline" />
        {marcados.length > 0 ? (
          <a href={`/imprimir/faa?ids=${marcados.join(",")}`} target="_blank" rel="noreferrer" className={acaoBtn}>
            Imprimir FAAs{marcados.length > 1 ? ` (${marcados.length})` : ""}
          </a>
        ) : (
          <span className={`${acaoBtn} pointer-events-none opacity-40`}>Imprimir FAAs</span>
        )}
        {atual ? (
          <Link href={`/pacientes/${atual.cidadaoId}`} className={acaoBtn}>
            Abrir prontuário
          </Link>
        ) : (
          <span className={`${acaoBtn} pointer-events-none opacity-40`}>Abrir prontuário</span>
        )}
        {atual ? (
          <Link href={`/pacientes/${atual.cidadaoId}/interacoes`} className={acaoBtn}>
            Interações
          </Link>
        ) : (
          <span className={`${acaoBtn} pointer-events-none opacity-40`}>Interações</span>
        )}
        {atual ? (
          <Link href={`/pacientes/${atual.cidadaoId}/curvas`} className={acaoBtn}>
            Curvas de crescimento
          </Link>
        ) : (
          <span className={`${acaoBtn} pointer-events-none opacity-40`}>Curvas de crescimento</span>
        )}
        {atual ? (
          <Link href="/regulacao" className={acaoBtn}>
            Regulação
          </Link>
        ) : (
          <span className={`${acaoBtn} pointer-events-none opacity-40`}>Regulação</span>
        )}
        {atual ? (
          <Link href="/territorio" className={acaoBtn}>
            Imóvel / Domicílio
          </Link>
        ) : (
          <span className={`${acaoBtn} pointer-events-none opacity-40`}>Imóvel / Domicílio</span>
        )}
      </form>
    </div>
  );
}
