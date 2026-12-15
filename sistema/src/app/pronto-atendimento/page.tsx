import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { Badge, btnDanger, btnPrimary, btnSm, btnSmPrimary, EmptyState, inputCls, labelCls } from "@/components/ui/primitives";
import { db } from "@/db/client";
import { formatarHoraNoFuso, hojeNoFuso } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { ultimoLocal } from "@/server/fila-integrada";
import { obterConfigMunicipio } from "@/server/municipio";
import { localAtivoDoUsuario } from "@/server/presenca";
import { filaProntoAtendimento } from "@/server/pronto-atendimento";
import { exigir, pode } from "@/server/rbac";
import { altaObsPa, darDosePa, suspenderPa } from "./actions";
import { BotaoChamarPa } from "./BotaoChamarPa";

export const dynamic = "force-dynamic";

export default async function ProntoAtendimento({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "prontuario:ler");
  const ator = comoAtor(s);
  const [sp, cfg] = await Promise.all([searchParams, obterConfigMunicipio(db)]);
  const fuso = cfg.fusoHorario;
  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : hojeNoFuso(fuso);
  const chama = pode(s.perfil, "fila:chamar");
  const aplicaDose = pode(s.perfil, "dose:administrar") || pode(s.perfil, "prescricao:escrever");
  const escrevePresc = pode(s.perfil, "prescricao:escrever");
  const escrevePront = pode(s.perfil, "prontuario:escrever");

  const [itens, localPres, ultLocal] = await Promise.all([
    filaProntoAtendimento(db, ator, dia),
    chama ? localAtivoDoUsuario(db, s.usuarioId, s.estabelecimentoId) : Promise.resolve(""),
    chama ? ultimoLocal(db, ator) : Promise.resolve(""),
  ]);
  const localPadrao = localPres || ultLocal || "Sala de Medicação";

  return (
    <Shell
      titulo="Sala de Medicação e Observação (P.A.)"
      subtitulo="Medicações ativas, administração de doses, pacientes em observação e chamado no painel."
      acoes={
        <>
          <Link className={btnSm} href="/integrada">
            Consulta Integrada
          </Link>
          <Link className={btnSm} href="/painel">
            Painel de Chamada
          </Link>
        </>
      }
    >
      <Card className="mb-5">
        <form className="flex flex-wrap items-end gap-3" aria-label="Filtrar data">
          <label className={labelCls}>
            Data de referência
            <input type="date" name="dia" defaultValue={dia} className={`${inputCls} !w-44`} />
          </label>
          <button className={btnPrimary}>Buscar</button>
        </form>
      </Card>

      {itens.length === 0 ? (
        <Card>
          <EmptyState
            titulo="Nenhum paciente aguardando medicação ou em observação"
            descricao="As prescrições de P.A. e os pacientes colocados em observação aparecem automaticamente aqui."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {itens.map((p) => (
            <Card key={p.cidadaoId}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/pacientes/${p.cidadaoId}?aba=pa`} className="text-[16px] font-semibold text-ink hover:text-accent hover:underline">
                      {p.paciente}
                    </Link>
                    {p.emObservacao && <Badge variant="warn">Em observação</Badge>}
                    {p.medicacoes.some((m) => m.dosesCount === 0) && <Badge variant="bad">Medicação pendente</Badge>}
                  </div>
                  <p className="text-[12px] text-muted">
                    Nasc. {p.nascimento.split("-").reverse().join("/")}
                    {p.cns ? ` · CNS ${p.cns}` : ""}
                    {p.horaObservacao ? ` · Obs. desde ${formatarHoraNoFuso(p.horaObservacao, fuso)}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {chama && <BotaoChamarPa cidadaoId={p.cidadaoId} localPadrao={localPadrao} />}
                  {p.emObservacao && p.agendamentoObservacaoId && escrevePront && (
                    <form action={altaObsPa}>
                      <input type="hidden" name="agendamentoId" value={p.agendamentoObservacaoId} />
                      <button className={btnSm}>Dar alta da observação</button>
                    </form>
                  )}
                  <Link href={`/pacientes/${p.cidadaoId}?aba=pa`} className={btnSm}>
                    Prontuário P.A.
                  </Link>
                </div>
              </div>

              {p.medicacoes.length === 0 ? (
                <p className="mt-3 text-[13px] text-muted">Nenhuma medicação ativa prescrita (apenas em observação).</p>
              ) : (
                <ul className="mt-3 divide-y divide-hairline">
                  {p.medicacoes.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[13px]">
                      <div>
                        <span className="font-medium text-ink">{m.medicamento}</span> — {m.posologia}
                        {m.via ? ` (${m.via})` : ""}
                        <div className="text-[12px] text-muted">
                          Prescrito às {formatarHoraNoFuso(m.prescritaEm, fuso)} por {m.prescritor} ·{" "}
                          <b>{m.dosesCount}</b> dose(s) aplicada(s)
                          {m.ultimaDoseEm ? ` (última às ${formatarHoraNoFuso(m.ultimaDoseEm, fuso)})` : ""}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {aplicaDose && (
                          <form action={darDosePa}>
                            <input type="hidden" name="id" value={m.id} />
                            <button className={btnSmPrimary}>Administrar dose</button>
                          </form>
                        )}
                        {escrevePresc && (
                          <form action={suspenderPa}>
                            <input type="hidden" name="id" value={m.id} />
                            <button className={`${btnDanger} !px-2.5 !py-1 !text-[12px]`}>Suspender</button>
                          </form>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </Shell>
  );
}
