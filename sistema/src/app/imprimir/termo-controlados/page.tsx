import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { termoControlados } from "@/server/relatorios";
import { Assinatura, Folha } from "../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
export default async function ImprimirTermo({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const s = await exigirSessao();
  const t = await termoControlados(db, comoAtor(s), (await searchParams).tipo ?? "ABERTURA");
  const abertura = t.tipo === "ABERTURA";
  return (
    <Folha titulo={`Termo de ${abertura ? "abertura" : "encerramento"} — livro de medicamentos controlados`} unidade={t.unidade.nome} cnes={t.unidade.cnes}>
      <p className="mb-4">Em {br(t.data)}, {abertura ? "fica aberto" : "fica encerrado"} o livro de registro de medicamentos sujeitos a controle especial (Portaria SVS/MS nº 344/98) da unidade acima, sob responsabilidade de <b>{t.responsavel.nome}</b>, com os saldos abaixo.</p>
      <table className="w-full border-collapse text-left text-[14px]"><thead><tr className="border-b border-black"><th className="py-1">Medicamento</th><th className="text-right">Saldo</th></tr></thead>
        <tbody>{t.itens.map((i, n) => <tr key={n} className="border-b border-black/20"><td className="py-1">{i.produto}</td><td className="text-right tabular-nums">{i.saldo} {i.unidade}</td></tr>)}</tbody></table>
      <Assinatura nome={t.responsavel.nome} cns={t.responsavel.cns} cbo={t.responsavel.cbo} data={br(t.data)} />
    </Folha>
  );
}
