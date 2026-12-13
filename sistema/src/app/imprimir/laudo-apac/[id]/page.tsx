import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { nomeCid } from "@/server/catalogo-diagnostico";
import { laudoApacParaImpressao } from "@/server/laudo-apac";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const SEXO: Record<string, string> = { M: "Masculino", F: "Feminino", I: "Ignorado" };

/** Laudo para solicitação/autorização de procedimento ambulatorial de alta complexidade (APAC): paciente, procedimentos, CIDs e justificativa. */
export default async function ImprimirLaudoApac({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await laudoApacParaImpressao(db, comoAtor(s), (await params).id);
  const l = x.l;
  const dia = l.criadoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const endereco = [x.logradouro && `${x.logradouro}${x.numeroEnd ? `, ${x.numeroEnd}` : ""}`, x.bairro].filter(Boolean).join(" - ");
  const sec = "mb-4 border border-black p-2 text-[14px]";
  const linhas = [{ procedimento: l.procedimentoPrincipal, quantidade: l.quantidadePrincipal, principal: true }, ...l.secundarios.map((s2) => ({ ...s2, principal: false }))];
  return (
    <Folha titulo="Laudo para solicitação / autorização de procedimento ambulatorial (APAC)" unidade={x.unidade} cnes={x.cnes}>
      <section className={sec}><p className="font-semibold">Paciente</p><p><b>{x.paciente}</b> · Sexo {SEXO[x.sexo] ?? x.sexo} · Nascimento {br(x.nascimento)}{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>{x.nomeMae && <p>Mãe: {x.nomeMae}</p>}{endereco && <p>Endereço: {endereco}</p>}</section>
      <section className={sec}><p className="mb-1 font-semibold">Procedimentos solicitados</p>
        <table className="w-full border-collapse text-left"><thead><tr className="border-b border-black"><th className="py-1">Código</th><th>Procedimento</th><th className="text-right">Qtde</th></tr></thead>
          <tbody>{linhas.map((p) => <tr key={p.procedimento}><td className="py-0.5">{p.procedimento}{p.principal ? " (principal)" : ""}</td><td>{x.nomes.get(p.procedimento) ?? ""}</td><td className="text-right">{p.quantidade}</td></tr>)}</tbody></table></section>
      <section className={sec}><p className="font-semibold">Diagnóstico</p><p>CID-10 principal: <b>{l.cidPrincipal ?? "—"}</b>{nomeCid(x.cidNomes, l.cidPrincipal) && ` ${nomeCid(x.cidNomes, l.cidPrincipal)}`}</p><p>Secundário: {l.cidSecundario ?? "—"}{nomeCid(x.cidNomes, l.cidSecundario) && ` ${nomeCid(x.cidNomes, l.cidSecundario)}`} · causa associada: {l.cidCausa ?? "—"}{nomeCid(x.cidNomes, l.cidCausa) && ` ${nomeCid(x.cidNomes, l.cidCausa)}`}</p></section>
      <section className={sec}><p className="font-semibold">Observações / justificativa</p><p className="whitespace-pre-wrap">{l.observacao ?? "—"}</p></section>
      <Assinatura nome={x.profissional} cns={x.cnsProf} cbo={x.cbo} data={dia} />
    </Folha>
  );
}
