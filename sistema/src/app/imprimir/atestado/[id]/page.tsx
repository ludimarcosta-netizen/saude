import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { atestadoParaImpressao, ROTULO_ATESTADO, TIPOS_ATESTADO } from "@/server/atestado";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const doc = (cns: string | null, cpf: string | null) => [cpf && `CPF ${cpf}`, cns && `CNS ${cns}`].filter(Boolean).join(", ");

export default async function ImprimirAtestado({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  const r = await atestadoParaImpressao(db, comoAtor(s), id);
  const a = r.a;
  const tipo = TIPOS_ATESTADO.includes(a.tipo as never) ? ROTULO_ATESTADO[a.tipo as keyof typeof ROTULO_ATESTADO] : a.tipo;
  const quem = <><b>{r.paciente}</b>{doc(r.cns, r.cpf) && ` (${doc(r.cns, r.cpf)})`}</>;
  const cid = a.mostrarCid && a.cid ? <> CID-10: <b>{a.cid}</b>.</> : null;
  return (
    <Folha titulo={tipo} unidade={r.unidade} cnes={r.cnes}>
      {a.tipo === "AFASTAMENTO" && <p>Atesto, para os devidos fins, que {quem} necessita de afastamento de suas atividades por <b>{a.dias} dia(s)</b>, de {br(a.dataInicial)} a {br(a.dataFinal!)}.{cid}</p>}
      {a.tipo === "ISOLAMENTO" && <p>Atesto, para os devidos fins, que {quem} deve permanecer em isolamento por <b>{a.dias} dia(s)</b>, de {br(a.dataInicial)} a {br(a.dataFinal!)}.{cid}</p>}
      {a.tipo === "LICENCA_MATERNIDADE" && <p>Atesto que {quem} está em licença-maternidade por <b>{a.dias} dias</b>, de {br(a.dataInicial)} a {br(a.dataFinal!)}.</p>}
      {a.tipo === "SANIDADE" && <p>Atesto que {quem} foi examinado(a) nesta data e encontra-se <b>{a.apto ? "apto(a)" : "inapto(a)"}</b> do ponto de vista físico e mental para as atividades a que se destina.</p>}
      {a.tipo === "COMPARECIMENTO" && <p>Declaro, para os devidos fins, que {a.acompanhante ? <><b>{a.acompanhante}</b> compareceu a esta unidade de saúde como acompanhante de </> : null}{quem}{a.acompanhante ? "" : " compareceu a esta unidade de saúde"} em {br(a.dataInicial)}{a.horaInicial ? <>, no horário das <b>{a.horaInicial}</b>{a.horaFinal ? <> às <b>{a.horaFinal}</b></> : null}</> : null}.</p>}
      {a.observacao && <p className="mt-4">Observação: {a.observacao}</p>}
      <Assinatura nome={r.profissional} cns={r.cnsProf} cbo={r.cbo} data={br(a.criadoEm.toISOString().slice(0, 10))} />
    </Folha>
  );
}
