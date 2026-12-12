import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { atestadoParaImpressao, ROTULO_ATESTADO, TIPOS_ATESTADO } from "@/server/atestado";
import { Assinatura, Folha } from "../../Folha";

const br = (d: string) => d.split("-").reverse().join("/");
const idade = (nasc: string, ref: string) => { const a = new Date(`${ref}T12:00:00Z`), n = new Date(`${nasc}T12:00:00Z`); let i = a.getUTCFullYear() - n.getUTCFullYear(); if (a.getUTCMonth() < n.getUTCMonth() || (a.getUTCMonth() === n.getUTCMonth() && a.getUTCDate() < n.getUTCDate())) i--; return i; };

/** Disposição do atestado do SIGSS: título, paciente (nascimento, idade, emitido em, endereço), corpo por tipo, CID, OBS, assinatura. */
export default async function ImprimirAtestado({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigirSessao();
  const { id } = await params;
  const r = await atestadoParaImpressao(db, comoAtor(s), id);
  const a = r.a;
  const emitido = a.criadoEm.toISOString().slice(0, 10);
  const hora = a.criadoEm.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const obs = a.observacao?.replace(/\s*\[SIGSS [\d-]+\]\s*$/, "").trim(); // a marca da importação não vai para o papel
  const tipo = TIPOS_ATESTADO.includes(a.tipo as never) ? ROTULO_ATESTADO[a.tipo as keyof typeof ROTULO_ATESTADO] : a.tipo;
  const endereco = [r.logradouro && `${r.logradouro}${r.numeroEnd ? `, ${r.numeroEnd}` : ""}`, r.bairro].filter(Boolean).join(" - ");
  return (
    <Folha titulo={tipo} unidade={r.unidade} cnes={r.cnes}>
      <div className="mb-6 grid grid-cols-2 gap-x-6 gap-y-1 text-[14px]">
        <p className="col-span-2">Atesto que {a.tipo === "COMPARECIMENTO" ? "na data " + br(a.dataInicial) + " " : ""}o(a) paciente: <b>{r.paciente}</b></p>
        <p>Nascimento: {br(r.nascimento)}</p><p>Idade: {idade(r.nascimento, emitido)} anos</p>
        <p>Emitido em: {br(emitido)} {hora}</p><p>{r.cns ? `CNS ${r.cns}` : r.cpf ? `CPF ${r.cpf}` : ""}</p>
        {endereco && <p className="col-span-2">Endereço: {endereco}</p>}
      </div>
      {(a.tipo === "AFASTAMENTO" || a.tipo === "ISOLAMENTO") && (
        <div>
          <p>{a.tipo === "ISOLAMENTO" ? "Deverá permanecer em isolamento" : "Deverá ficar afastado de suas atividades"} no período de:</p>
          <p className="my-2 font-semibold">Início: {br(a.dataInicial)} &nbsp;&nbsp; Retorno: {br(a.dataFinal!)} &nbsp;&nbsp; {a.dias} dia(s).</p>
          {a.mostrarCid && a.cid ? <p>Pelo(s) motivo(s) abaixo relacionado(s). CID: <b>{a.cid}</b></p> : null}
        </div>)}
      {a.tipo === "LICENCA_MATERNIDADE" && (
        <div>
          <p>Deverá ficar afastada de suas atividades profissionais no período de {a.dias} dias, a contar da data abaixo informada:</p>
          <p className="my-2 font-semibold">Início: {br(a.dataInicial)} &nbsp;&nbsp; Fim: {br(a.dataFinal!)}</p>
          <p className="text-[13px]">Em conformidade com o que dispõe o Inciso XVIII do Art. 7º da Constituição Federal de 08 de outubro de 1988 e instrução normativa do INSS nº 001 de 12 de outubro de 1988.</p>
        </div>)}
      {a.tipo === "SANIDADE" && <p>Encontra-se <b>{a.apto ? "apto(a)" : "inapto(a)"}</b> do ponto de vista físico e mental para as atividades a que se destina, após exame realizado nesta data.</p>}
      {a.tipo === "COMPARECIMENTO" && (
        <div>
          <p>Compareceu neste consultório para consulta{a.horaInicial ? <> no período das <b>{a.horaInicial}</b>{a.horaFinal ? <> às <b>{a.horaFinal}</b></> : null}</> : null}.</p>
          {a.acompanhante && <p className="mt-2">Acompanhante: <b>{a.acompanhante}</b></p>}
        </div>)}
      {obs && <p className="mt-4">OBS: {obs}</p>}
      <Assinatura nome={r.profissional} cns={r.cnsProf} cbo={r.cbo} data={br(emitido)} />
    </Folha>
  );
}
