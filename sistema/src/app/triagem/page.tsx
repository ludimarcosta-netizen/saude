import Link from "next/link";
import { Acao, Card, Shell } from "@/components/Shell";
import { Badge, btnPrimary, btnSm, EmptyState, inputCls, labelCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { formatarHoraNoFuso, hojeNoFuso } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chegadasDoDia } from "@/server/chegada-triagem";
import { ultimoLocal } from "@/server/fila-integrada";
import { obterConfigMunicipio } from "@/server/municipio";
import { pode } from "@/server/rbac";
import { acao } from "./actions";
import { BotaoChamarTriagem } from "./BotaoChamarTriagem";
import { FormChegada } from "./FormChegada";

const SIT: Record<string, { rotulo: string; variant: "warn" | "ok" | "bad" | "neutral" }> = {
  AGUARDANDO_TRIAGEM: { rotulo: "Aguardando triagem", variant: "warn" },
  TRIADO: { rotulo: "Triado", variant: "ok" },
  FALTANTE: { rotulo: "Faltante", variant: "bad" },
  SAIU: { rotulo: "Saiu", variant: "neutral" },
};

export default async function Triagem({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const s = await exigirSessao();
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : hojeNoFuso(fuso);
  const ator = comoAtor(s);
  const escreve = pode(s.perfil, "cidadao:escrever");
  const chama = pode(s.perfil, "fila:chamar");

  const [itens, localPadrao] = await Promise.all([
    chegadasDoDia(db, ator, dia),
    chama ? ultimoLocal(db, ator, "TRIAGEM") : Promise.resolve(""),
  ]);

  return (
    <Shell
      titulo="Acolhimento / Triagem"
      subtitulo="Registro de chegada, chamado de triagem, medidas e classificação de risco."
      acoes={
        <>
          <Link className={btnSm} href="/integrada">
            Consulta Integrada
          </Link>
          <Link className={btnSm} href="/painel-triagem">
            Painel da Triagem
          </Link>
          <Link className={btnSm} href="/triagem/relatorio">
            Relatório de triagem
          </Link>
        </>
      }
    >
      <Card className="mb-5">
        <form className="mb-4 flex flex-wrap items-end gap-3" aria-label="Data">
          <label className={labelCls}>
            Data
            <input type="date" name="dia" defaultValue={dia} className={`${inputCls} !w-44`} />
          </label>
          <button className={btnPrimary}>Buscar</button>
        </form>

        {itens.length === 0 ? (
          <EmptyState titulo="Nenhuma chegada registrada nesta data" descricao="Registre a chegada de um paciente no formulário abaixo." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                  <th className="px-3 py-2.5">Chegada</th>
                  <th className="px-3 py-2.5">Paciente</th>
                  <th className="px-3 py-2.5">Acompanhante</th>
                  <th className="px-3 py-2.5">Situação</th>
                  <th className="px-3 py-2.5">Encaminhado para</th>
                  {chama && <th className="px-3 py-2.5">Chamar</th>}
                  <th className="px-3 py-2.5 text-center">Classificação</th>
                  {escreve && <th className="px-3 py-2.5 text-center">Faltante</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {itens.map((c) => {
                  const st = SIT[c.situacao] ?? { rotulo: c.situacao, variant: "neutral" as const };
                  return (
                    <tr key={c.id} className="transition hover:bg-surface-soft/50">
                      <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-muted">
                        {formatarHoraNoFuso(c.chegouEm, fuso)}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-ink">
                        <Link href={`/pacientes/${c.cidadaoId}`} className="hover:text-accent hover:underline">
                          {c.nome}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-muted">{c.acompanhante ?? "—"}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant={st.variant}>{st.rotulo}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-ink-secondary">
                        {c.profissionalDestino ?? "—"}
                      </td>
                      {chama && (
                        <td className="px-3 py-2.5">
                          {c.situacao === "AGUARDANDO_TRIAGEM" && (
                            <BotaoChamarTriagem id={c.id} localPadrao={localPadrao} />
                          )}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-center">
                        {(c.situacao === "AGUARDANDO_TRIAGEM" || c.situacao === "TRIADO") && (
                          <Link className={btnSm} href={`/pacientes/${c.cidadaoId}?aba=triagem#medidas`}>
                            {c.situacao === "TRIADO" ? "Retriar" : "Triar agora"}
                          </Link>
                        )}
                      </td>
                      {escreve && (
                        <td className="px-3 py-2.5 text-center">
                          {c.situacao === "AGUARDANDO_TRIAGEM" && (
                            <form action={acao}>
                              <input type="hidden" name="id" value={c.id} />
                              <button name="acao" value="faltante" className={`${btnSm} border-red-200 text-bad hover:bg-red-50`}>
                                Faltante
                              </button>
                            </form>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {escreve && (
        <Acao titulo="Registrar chegada para triagem" aberto>
          <FormChegada />
        </Acao>
      )}
    </Shell>
  );
}
