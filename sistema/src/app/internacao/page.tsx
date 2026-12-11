import Link from "next/link";
import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { mapaDeLeitos } from "@/server/internacao";
import { exigir, pode } from "@/server/rbac";
import { FormAdmissao, FormAlta, FormLeito, FormTransferencia } from "./Formularios";

export default async function Internacao() {
  const s = await exigirSessao();
  exigir(s.perfil, "internacao:ler");
  const mapa = await mapaDeLeitos(db, comoAtor(s));
  const setores = Map.groupBy(mapa, (l) => l.setor);
  const gerir = pode(s.perfil, "internacao:gerir");
  const livres = mapa.filter((l) => !l.ocupado).map((l) => ({ id: l.leitoId, rotulo: `${l.setor} · ${l.codigo}` }));
  const internados = mapa.filter((l) => l.ocupado && l.internacaoId).map((l) => ({ id: l.internacaoId!, rotulo: `${l.paciente} (${l.codigo})` }));
  const ocupados = mapa.filter((l) => l.ocupado).length;
  return (
    <Shell titulo="Internação · Mapa de leitos">
      <p className="mb-4 text-[14px] text-muted">{ocupados} de {mapa.length} leitos ocupados</p>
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
          <section><h2 className="mb-3 text-[17px] font-semibold">Alta</h2><FormAlta internados={internados} /></section>
          <section><h2 className="mb-3 text-[17px] font-semibold">Novo leito</h2><FormLeito /></section>
        </Card>)}
    </Shell>
  );
}
