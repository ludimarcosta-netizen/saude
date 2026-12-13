import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { internadosDaUnidade, mapaDeLeitos, medicosDaUnidade } from "@/server/internacao";
import { exigir, pode } from "@/server/rbac";
import { FormAdmissao, FormAlta, FormLeito, FormResponsavel, FormTransferencia } from "./Formularios";

export default async function Internacao() {
  const s = await exigirSessao();
  exigir(s.perfil, "internacao:ler");
  const [mapa, lista, medicos] = await Promise.all([mapaDeLeitos(db, comoAtor(s)), internadosDaUnidade(db, comoAtor(s)), medicosDaUnidade(db, comoAtor(s))]);
  const setores = Map.groupBy(mapa, (l) => l.setor);
  const gerir = pode(s.perfil, "internacao:gerir");
  const livres = mapa.filter((l) => !l.ocupado).map((l) => ({ id: l.leitoId, rotulo: `${l.setor} · ${l.codigo}` }));
  const internados = mapa.filter((l) => l.ocupado && l.internacaoId).map((l) => ({ id: l.internacaoId!, rotulo: `${l.paciente} (${l.codigo})` }));
  const ocupados = mapa.filter((l) => l.ocupado).length;
  return (
    <Shell titulo="Internação · Mapa de leitos">
      <p className="mb-4 text-[14px] text-muted">{ocupados} de {mapa.length} leitos ocupados</p>
      {lista.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-[17px] font-semibold">Internados</h2>
          <div className="overflow-x-auto"><table className="w-full text-left text-[14px]"><thead className="text-muted"><tr><th className="py-2 pr-3">Internado em</th><th className="pr-3">Paciente</th><th className="pr-3">Idade</th><th className="pr-3">Leito</th><th className="pr-3">Dias</th><th>Médico responsável</th></tr></thead>
            <tbody className="divide-y divide-hairline">{lista.map((x) => (
              <tr key={x.internacaoId}><td className="py-2 pr-3 tabular-nums">{x.admitidoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                <td className="pr-3"><Link className="text-accent" href={`/internacao/${x.internacaoId}`}>{x.paciente}</Link>{x.prontuario && <span className="ml-2 text-[12px] text-muted" title="Nº do prontuário nesta unidade">pront. {x.prontuario}</span>} <a className="ml-2 text-[12px] text-muted hover:text-accent" href={`/imprimir/laudo-aih/${x.internacaoId}`} target="_blank">laudo AIH</a></td><td className="pr-3">{x.idade} anos</td><td className="pr-3">{x.leito}</td><td className="pr-3 tabular-nums">{x.dias}</td><td>{x.medico}</td></tr>))}</tbody></table></div>
        </Card>)}
      {mapa.length === 0 && <Card><p className="text-muted">Nenhum leito cadastrado neste estabelecimento.</p></Card>}
      {[...setores].map(([setor, leitos]) => (
        <Card key={setor} className="mb-6">
          <h2 className="mb-3 text-[17px] font-semibold">{setor}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {leitos.map((l) => (
              <li key={l.leitoId}>
                {l.internacaoId ? (
                  <Link href={`/internacao/${l.internacaoId}`} className="block rounded-2xl bg-accent/10 px-4 py-3 text-[14px]">
                    <span className="font-medium">{l.codigo}</span><span className="block truncate text-muted">{l.paciente}</span></Link>
                ) : (
                  <div className="rounded-2xl bg-black/[.04] px-4 py-3 text-[14px]"><span className="font-medium">{l.codigo}</span><span className="block text-muted">Livre</span></div>
                )}
              </li>))}
          </ul>
        </Card>))}
      {gerir && (
        <Card className="mb-6 space-y-6">
          <section><h2 className="mb-3 text-[17px] font-semibold">Internar paciente</h2><FormAdmissao livres={livres} /></section>
          <section><h2 className="mb-3 text-[17px] font-semibold">Transferir de leito</h2><FormTransferencia internados={internados} livres={livres} /></section>
          <section><h2 className="mb-3 text-[17px] font-semibold">Transferir profissional responsável</h2><FormResponsavel internados={internados} medicos={medicos.map((m) => ({ id: m.id, rotulo: m.nome }))} /></section>
          <section><h2 className="mb-3 text-[17px] font-semibold">Alta</h2><FormAlta internados={internados} /></section>
          <section><h2 className="mb-3 text-[17px] font-semibold">Novo leito</h2><FormLeito /></section>
        </Card>)}
    </Shell>
  );
}
