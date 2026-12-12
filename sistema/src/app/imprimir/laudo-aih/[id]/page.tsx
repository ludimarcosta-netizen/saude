import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { laudoAihParaImpressao } from "@/server/internacao";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const CLINICA: Record<string, string> = { "01": "Cirúrgica", "02": "Obstétrica", "03": "Clínica médica", "04": "Crônicos", "05": "Psiquiatria", "06": "Pneumologia sanitária", "07": "Pediátrica", "08": "Reabilitação", "09": "Hospital dia" };
export default async function ImprimirLaudoAih({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await laudoAihParaImpressao(db, comoAtor(s), (await params).id);
  const i = x.i;
  const dia = i.admitidoEm.toISOString().slice(0, 10);
  const endereco = [x.logradouro && `${x.logradouro}${x.numeroEnd ? `, ${x.numeroEnd}` : ""}`, x.bairro].filter(Boolean).join(" - ");
  return (
    <Folha titulo="Laudo para solicitação / autorização de internação hospitalar" unidade={x.unidade} cnes={x.cnes}>
      <section className="mb-4 text-[14px]">
        <p>Paciente: <b>{x.paciente}</b> · Sexo {x.sexo} · Nascimento {br(x.nascimento)}{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>
        {x.nomeMae && <p>Mãe: {x.nomeMae}</p>}
        {endereco && <p>Endereço: {endereco}</p>}
      </section>
      <section className="mb-4 text-[14px]">
        <p>Caráter da internação: <b>{i.carater === "URGENCIA" ? "Urgência" : "Eletivo"}</b>{i.clinica ? ` · Clínica: ${CLINICA[i.clinica] ?? i.clinica}` : ""} · Leito {x.setor} / {x.leito}</p>
        <p>Procedimento solicitado: <b>{x.procedimentoNome ?? i.procedimentoSolicitado ?? "—"}</b>{i.procedimentoSolicitado ? ` (${i.procedimentoSolicitado})` : ""}</p>
        <p>CID-10 principal: <b>{i.cidPrincipal}</b>{i.cidSecundario ? ` · secundário: ${i.cidSecundario}` : ""}{i.cidCausasAssociadas ? ` · causas associadas: ${i.cidCausasAssociadas}` : ""}</p>
        {i.tipoAcidente && <p>Causa externa: {i.tipoAcidente.replace("_", " ").toLowerCase()}</p>}
      </section>
      <section className="text-[14px]"><p className="font-semibold">Justificativa clínica / observações</p><p className="whitespace-pre-wrap">{i.observacao ?? "—"}</p></section>
      <Assinatura nome={x.medico} cns={x.cnsMedico} cbo={x.cbo} data={br(dia)} />
    </Folha>
  );
}
