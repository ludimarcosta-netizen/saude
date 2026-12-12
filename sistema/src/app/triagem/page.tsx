import Link from "next/link";
import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chegadasDoDia } from "@/server/chegada-triagem";
import { ultimoLocal } from "@/server/fila-integrada";
import { pode } from "@/server/rbac";
import { acao } from "./actions";
import { BotaoChamarTriagem } from "./BotaoChamarTriagem";
import { FormChegada } from "./FormChegada";

const SIT: Record<string, string> = { AGUARDANDO_TRIAGEM: "Aguardando triagem", TRIADO: "Triado", FALTANTE: "Faltante", SAIU: "Saiu" };
const hora = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const th = "border border-[#b9cadb] px-1";

/** Acolhimento/Triagem: a recepção registra a chegada; a enfermagem tria (medidas e classificação de risco) e o paciente segue para a Consulta Integrada. */
export default async function Triagem({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const s = await exigirSessao();
  const q = (await searchParams).dia;
  const dia = q && /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : hoje();
  const itens = await chegadasDoDia(db, comoAtor(s), dia);
  const escreve = pode(s.perfil, "cidadao:escrever");
  const chama = pode(s.perfil, "fila:chamar");
  const localPadrao = chama ? await ultimoLocal(db, comoAtor(s), "TRIAGEM") : "";
  return (
    <Shell titulo="Acolhimento / Triagem">
      <div className="janela">
        <form className="flex items-end gap-3 p-3 text-[12px]" aria-label="Data"><label>Data *<input type="date" name="dia" defaultValue={dia} className="mt-0.5 block border border-[#8aa3bb] px-1 py-0.5" /></label><button className="border border-[#2f5b87] bg-gradient-to-b from-[#5a8fc2] to-[#3f74a8] px-4 py-1 text-white">Buscar</button><Link className="ml-auto text-accent" href="/triagem/relatorio">Relatório</Link></form>
        <div className="px-3 pb-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="bg-gradient-to-b from-[#f4f8fc] to-[#d5e2ef] text-left"><th className={th}>Chegada</th><th className={th}>Nome do Usuário do Serviço</th><th className={th}>Acompanhante</th><th className={th}>Situação</th>{chama && <th className={th}>Chamar</th>}<th className={`${th} text-center`}>Triar</th>{escreve && <th className={`${th} text-center`}>Faltante</th>}</tr></thead>
            <tbody>
              {itens.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">Nenhum registro</td></tr>}
              {itens.map((c) => (
                <tr key={c.id} className="border-b border-[#dfe8f1] hover:bg-[#f2f7fc]">
                  <td className="px-1 tabular-nums">{hora(c.chegouEm)}</td><td className="px-1 font-medium">{c.nome}</td><td className="px-1 text-muted">{c.acompanhante}</td>
                  <td className="px-1">{SIT[c.situacao]}</td>
                  {chama && <td className="px-1 text-center">{c.situacao === "AGUARDANDO_TRIAGEM" && <BotaoChamarTriagem id={c.id} localPadrao={localPadrao} />}</td>}
                  <td className="px-1 text-center">{c.situacao === "AGUARDANDO_TRIAGEM" || c.situacao === "TRIADO" ? <Link className="text-accent" href={`/pacientes/${c.cidadaoId}#medidas`}>{c.situacao === "TRIADO" ? "Retriar" : "Triar"}</Link> : null}</td>
                  {escreve && <td className="px-1 text-center">{c.situacao === "AGUARDANDO_TRIAGEM" && <form action={acao}><input type="hidden" name="id" value={c.id} /><button name="acao" value="faltante" className="text-bad">Faltante</button></form>}</td>}
                </tr>))}
            </tbody>
          </table>
          <p className="mt-1 text-right text-[11px] text-muted">{itens.length} registro(s)</p>
        </div>
      </div>
      {escreve && <details open className="janela mt-3"><summary className="janela-titulo cursor-pointer">Registrar chegada (agendamento de triagem)</summary><FormChegada /></details>}
    </Shell>
  );
}
