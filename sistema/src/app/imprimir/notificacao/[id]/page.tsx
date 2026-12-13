import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { notificacaoParaImpressao } from "@/server/vigilancia";
import { rotuloSE } from "@/lib/domain/semana-epi";
import { nomeCid } from "@/server/catalogo-diagnostico";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const SEXO: Record<string, string> = { M: "Masculino", F: "Feminino", I: "Ignorado" };
/** Ficha de notificação: 1 dados gerais, 2 notificação individual, 3 residência, 4 classificação, como na ficha do SINAN. */
export default async function ImprimirNotificacao({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const x = await notificacaoParaImpressao(db, comoAtor(s), (await params).id);
  const n = x.n;
  const endereco = [x.logradouro && `${x.logradouro}${x.numeroEnd ? `, ${x.numeroEnd}` : ""}`, x.bairro].filter(Boolean).join(" - ");
  const obs = n.observacao.replace(/\s*\[SIGSS [a-z]* ?[\d-]+\]\s*$/, "").trim(); // a marca da importação não vai para o papel
  const sec = "mb-4 border border-black p-2 text-[14px]";
  return (
    <Folha titulo="Ficha de notificação de agravo" unidade={x.unidade} cnes={x.cnes}>
      <section className={sec}><p className="font-semibold">Dados gerais</p><p>Agravo (CID-10): <b>{n.cid10}</b>{nomeCid(x.cidNomes, n.cid10) && ` ${nomeCid(x.cidNomes, n.cid10)}`} · Prazo: {n.prazo === "IMEDIATA" ? "imediata (até 24 h)" : "semanal"}</p><p>Data da notificação: {br(n.dataNotificacao)} · Data dos primeiros sintomas: {br(n.dataSintomas)}</p></section>
      <section className={sec}><p className="font-semibold">Notificação individual</p><p>Nome: <b>{x.paciente}</b></p><p>Nascimento: {br(x.nascimento)} · Sexo: {SEXO[x.sexo] ?? x.sexo}{x.cns ? ` · CNS ${x.cns}` : ""}{x.cpf ? ` · CPF ${x.cpf}` : ""}</p>{x.nomeMae && <p>Nome da mãe: {x.nomeMae}</p>}</section>
      <section className={sec}><p className="font-semibold">Semana epidemiológica</p><p>Notificação: <b>{rotuloSE(n.dataNotificacao)}</b> · Primeiros sintomas: <b>{rotuloSE(n.dataSintomas)}</b></p></section>
      <section className={sec}><p className="font-semibold">Dados de residência</p><p>{endereco || "—"}</p></section>
      <section className={sec}><p className="font-semibold">Classificação</p><p>Situação: {n.classificacao === "CONFIRMADO" ? "Confirmado" : n.classificacao === "DESCARTADO" ? "Descartado" : "Suspeito"}{n.encerradaEm ? ` · encerrada em ${br(n.encerradaEm.toISOString().slice(0, 10))}` : ""}</p>{obs && <p className="whitespace-pre-wrap">Observações: {obs}</p>}</section>
      {n.investigado && <section className={sec}><p className="font-semibold">Investigação</p><p>Caso investigado em {n.dataInvestigacao ? br(n.dataInvestigacao) : "—"}</p>{n.resultadoInvestigacao && <p className="whitespace-pre-wrap">Resultado: {n.resultadoInvestigacao}</p>}</section>}
      <Assinatura nome={x.notificador} cns={x.cnsNotificador} cbo={x.cbo} data={br(n.dataNotificacao)} />
    </Folha>
  );
}
