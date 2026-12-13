import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { laudoAihParaImpressao } from "@/server/internacao";
import { nomeCid } from "@/server/catalogo-diagnostico";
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
        <p>CID-10 principal: <b>{i.cidPrincipal}</b>{nomeCid(x.cidNomes, i.cidPrincipal) && ` ${nomeCid(x.cidNomes, i.cidPrincipal)}`}{i.cidSecundario ? ` · secundário: ${i.cidSecundario}` : ""}{i.cidCausasAssociadas ? ` · causas associadas: ${i.cidCausasAssociadas}` : ""}</p>
        {i.tipoAcidente && <p>Causa externa: {i.tipoAcidente.replace("_", " ").toLowerCase()}</p>}
      </section>
      <section className="space-y-2 text-[14px]">
        {i.diagnosticoInicial && <p>Diagnóstico inicial: <b>{i.diagnosticoInicial}</b></p>}
        {x.responsavel && <p>Responsável: <b>{x.responsavel.nome}</b>{x.responsavel.cns ? ` · CNS ${x.responsavel.cns}` : ""}{x.responsavel.cpf ? ` · CPF ${x.responsavel.cpf}` : ""}</p>}
        <div><p className="font-semibold">Principais sinais e sintomas clínicos</p><p className="whitespace-pre-wrap">{i.sintomas ?? "—"}</p></div>
        <div><p className="font-semibold">Condições que justificam a internação</p><p className="whitespace-pre-wrap">{i.justificativaInternacao ?? "—"}</p></div>
        <div><p className="font-semibold">Principais resultados de provas diagnósticas</p><p className="whitespace-pre-wrap">{i.resultadosProvas ?? "—"}</p></div>
        <div><p className="font-semibold">Justificativa clínica / observações</p><p className="whitespace-pre-wrap">{i.observacao ?? "—"}</p></div>
      </section>
      <Assinatura nome={x.medico} cns={x.cnsMedico} cbo={x.cbo} data={br(dia)} />
    </Folha>
  );
}
