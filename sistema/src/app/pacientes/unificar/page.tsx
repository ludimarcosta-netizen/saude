import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { cidadao } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { pode } from "@/server/rbac";
import { historicoUnificacoes, previaUnificacao } from "@/server/unificacao";
import { desfazer, unificar } from "./actions";

const UUID = /^[0-9a-f-]{36}$/i;
const th = "border-b border-hairline px-3 py-2", campo = "mt-0.5 block w-full rounded-lg border border-hairline bg-card bg-white px-1 py-0.5";
const br = (d: string) => d.split("-").reverse().join("/");
type Sp = { destino?: string; origem?: string; ok?: string; erro?: string };

/** Resolve o que foi digitado (id, CPF, CNS ou nome): um só cadastro vira escolha; vários viram lista para escolher. */
async function resolver(ator: ReturnType<typeof comoAtor>, v?: string) {
  if (!v?.trim()) return { escolhido: null, candidatos: [] as Awaited<ReturnType<typeof buscarCidadaos>> };
  if (UUID.test(v)) { const [c] = await db.select().from(cidadao).where(and(eq(cidadao.id, v), isNull(cidadao.excluidoEm))); return { escolhido: c ?? null, candidatos: [] as Awaited<ReturnType<typeof buscarCidadaos>> }; }
  const l = await buscarCidadaos(db, ator, v);
  return { escolhido: l.length === 1 ? l[0] : null, candidatos: l.length > 1 ? l.slice(0, 15) : [] };
}

/** Unificação de cadastros (SIGSS: Unificação de Código e Reverter Unificação): escolhe destino e duplicado, mostra a prévia e confirma com motivo. */
export default async function Unificar({ searchParams }: { searchParams: Promise<Sp> }) {
  const s = await exigirSessao();
  if (!pode(s.perfil, "cidadao:excluir")) notFound();
  const sp = await searchParams, ator = comoAtor(s);
  const [d, o] = await Promise.all([resolver(ator, sp.destino), resolver(ator, sp.origem)]);
  const previa = d.escolhido && o.escolhido ? await previaUnificacao(db, ator, d.escolhido.id, o.escolhido.id).catch((e: unknown) => ({ erro: e instanceof Error ? e.message : "Erro" })) : null;
  const historico = await historicoUnificacoes(db, ator, 30);
  const link = (campoQ: "destino" | "origem", id: string) => `/pacientes/unificar?${new URLSearchParams({ destino: campoQ === "destino" ? id : (d.escolhido?.id ?? sp.destino ?? ""), origem: campoQ === "origem" ? id : (o.escolhido?.id ?? sp.origem ?? "") })}`;
  const bloco = (rot: string, campoQ: "destino" | "origem", r: typeof d) => (
    <div>
      <label className="text-[12px]">{rot} *<input name={campoQ} defaultValue={r.escolhido ? (campoQ === "destino" ? sp.destino : sp.origem) ?? "" : (campoQ === "destino" ? sp.destino : sp.origem) ?? ""} placeholder="CPF, CNS ou nome" className={campo} /></label>
      {r.escolhido && <p className="mt-1 text-[12px]"><b>{r.escolhido.nome}</b> · {br(r.escolhido.nascimento)}{r.escolhido.cns ? ` · CNS ${r.escolhido.cns}` : ""}{r.escolhido.cpf ? ` · CPF ${r.escolhido.cpf}` : ""}{r.escolhido.nomeMae ? ` · Mãe: ${r.escolhido.nomeMae}` : ""}</p>}
      {r.candidatos.length > 0 && <ul className="mt-1 max-h-48 overflow-auto rounded-lg border border-hairline text-[12px]">{r.candidatos.map((c) => <li key={c.id} className="border-b border-hairline px-1 py-0.5"><Link className="text-accent" href={link(campoQ, c.id)}>{c.nome}</Link> · {br(c.nascimento)}{c.nomeMae ? ` · ${c.nomeMae}` : ""}</li>)}</ul>}
    </div>
  );
  return (
    <Shell titulo="Unificação de código">
      <div className="janela">
        <form className="grid gap-3 p-3 sm:grid-cols-3" aria-label="Escolher cadastros">
          {bloco("Cadastro a manter (destino)", "destino", d)}{bloco("Cadastro duplicado (será unificado)", "origem", o)}
          <button className="w-fit self-end rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Buscar</button>
        </form>
        {sp.ok && <p role="status" className="px-3 pb-2 text-[13px] text-ok">{sp.ok}</p>}
        {sp.erro && <p role="alert" className="px-3 pb-2 text-[13px] text-bad">{sp.erro}</p>}
        {previa && "erro" in previa && <p role="alert" className="px-3 pb-2 text-[13px] text-bad">{previa.erro}</p>}
        {previa && !("erro" in previa) && (
          <form action={unificar} className="space-y-2 border-t border-hairline p-3 text-[12px]">
            <input type="hidden" name="destinoId" value={previa.destino.id} /><input type="hidden" name="origemId" value={previa.origem.id} />
            <p>Serão movidos <b>{previa.total}</b> registro(s) de <b>{previa.origem.nome}</b> para <b>{previa.destino.nome}</b>{previa.tabelas.length > 0 && <>: {previa.tabelas.map((t) => `${t.tabela} (${t.n})`).join(", ")}</>}. O cadastro duplicado ficará inativo; CPF e CNS ausentes no destino são copiados. A operação pode ser desfeita no histórico abaixo.</p>
            <label className="block max-w-xl">Motivo *<input name="motivo" required minLength={5} maxLength={300} className={campo} /></label>
            <button className="rounded-lg bg-accent px-4 py-1.5 text-[13px] font-medium text-white shadow-xs transition hover:bg-accent-hover">Unificar</button>
          </form>)}
      </div>
      <div className="janela mt-3">
        <div className="janela-titulo">Histórico de unificações</div>
        <div className="overflow-x-auto p-3">
          <table className="w-full border-collapse text-[12px]">
            <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className={th}>Data</th><th className={th}>Destino</th><th className={th}>Duplicado</th><th className={th}>Registros</th><th className={th}>Motivo</th><th className={th}>Feito por</th><th className={th}>Situação</th></tr></thead>
            <tbody>
              {historico.length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-muted">Nenhuma unificação</td></tr>}
              {historico.map(({ u, feitoPor, destinoNome, origemNome }) => (
                <tr key={u.id} className="border-b border-hairline align-top">
                  <td className="px-1 tabular-nums">{u.criadoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td><td className="px-1">{destinoNome}</td><td className="px-1">{origemNome}</td><td className="px-1 tabular-nums">{u.totalMovidos}</td><td className="px-1">{u.motivo}</td><td className="px-1 text-muted">{feitoPor}</td>
                  <td className="px-1">{u.desfeitoEm ? `Desfeita em ${u.desfeitoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : <form action={desfazer}><input type="hidden" name="id" value={u.id} /><button className="text-bad">Desfazer</button></form>}</td>
                </tr>))}
            </tbody>
          </table>
        </div>
      </div>
    </Shell>
  );
}
