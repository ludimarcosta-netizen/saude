import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { formatarDataBr } from "@/lib/domain/data-hora";
import { comoAtor, exigirSessao } from "@/server/auth";
import { internadosDaUnidade, mapaDeLeitos, medicosDaUnidade } from "@/server/internacao";
import { obterConfigMunicipio } from "@/server/municipio";
import { exigir, pode } from "@/server/rbac";
import { InternacaoWorkspace } from "./InternacaoWorkspace";

export default async function Internacao() {
  const s = await exigirSessao();
  exigir(s.perfil, "internacao:ler");
  const ator = comoAtor(s);

  const [cfg, mapa, lista, medicos] = await Promise.all([
    obterConfigMunicipio(db),
    mapaDeLeitos(db, ator),
    internadosDaUnidade(db, ator),
    medicosDaUnidade(db, ator),
  ]);
  const fuso = cfg.fusoHorario;
  const setores = [...Map.groupBy(mapa, (l) => l.setor).entries()];
  const gerir = pode(s.perfil, "internacao:gerir");
  const livres = mapa.filter((l) => !l.ocupado).map((l) => ({ id: l.leitoId, rotulo: `${l.setor} · ${l.codigo}` }));
  const internados = mapa.filter((l) => l.ocupado && l.internacaoId).map((l) => ({ id: l.internacaoId!, rotulo: `${l.paciente} (${l.codigo})` }));
  const ocupados = mapa.filter((l) => l.ocupado).length;

  return (
    <Shell
      titulo="Internação · Mapa de leitos"
      subtitulo={`${ocupados} de ${mapa.length} leitos ocupados nesta unidade.`}
    >
      {lista.length > 0 && (
        <Card className="mb-5">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Pacientes internados ({lista.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-hairline bg-surface-soft text-[12px] font-semibold text-ink-secondary">
                  <th className="px-3 py-2.5">Admissão</th>
                  <th className="px-3 py-2.5">Paciente</th>
                  <th className="px-3 py-2.5">Idade</th>
                  <th className="px-3 py-2.5">Leito</th>
                  <th className="px-3 py-2.5 text-right">Dias</th>
                  <th className="px-3 py-2.5">Médico responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {lista.map((x) => (
                  <tr key={x.internacaoId} className="hover:bg-surface-soft/50">
                    <td className="px-3 py-2.5 font-mono text-[12px] tabular-nums text-muted">
                      {formatarDataBr(x.admitidoEm, fuso)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Link className="font-medium text-accent hover:underline" href={`/internacao/${x.internacaoId}`}>
                        {x.paciente}
                      </Link>
                      {x.prontuario && (
                        <span className="ml-2 font-mono text-[11px] text-muted" title="Nº do prontuário nesta unidade">
                          pront. {x.prontuario}
                        </span>
                      )}
                      <a className="ml-2 text-[12px] text-muted hover:text-accent hover:underline" href={`/imprimir/laudo-aih/${x.internacaoId}`} target="_blank">
                        Laudo AIH
                      </a>
                    </td>
                    <td className="px-3 py-2.5 text-muted">{x.idade} anos</td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">{x.leito}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{x.dias}</td>
                    <td className="px-3 py-2.5 text-muted">{x.medico}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <InternacaoWorkspace
        setores={setores}
        gerir={gerir}
        livres={livres}
        internados={internados}
        medicos={medicos.map((m) => ({ id: m.id, rotulo: m.nome }))}
      />
    </Shell>
  );
}
