import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { estabelecimento } from "@/db/schema";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarCotas } from "@/server/agenda";
import { exigir, pode } from "@/server/rbac";
import { hoje as hojeBrasilia } from "@/server/estoque";
import { alternarCota } from "./actions";
import { FormCota } from "./Formularios";

export const dynamic = "force-dynamic";
const br = (d: string) => d.split("-").reverse().join("/");

/** Cotas de agenda (SIGSS: cotas de convênio por origem e destino): quantas consultas uma unidade pode marcar na agenda de outra, no período. */
export default async function Cotas({ searchParams }: { searchParams: Promise<{ todas?: string }> }) {
  const s = await exigirSessao();
  exigir(s.perfil, "agenda:ler");
  const q = await searchParams;
  const cotas = await listarCotas(db, comoAtor(s), { todas: q.todas === "1" });
  const unidades = await db.select({ id: estabelecimento.id, nome: estabelecimento.nome }).from(estabelecimento).orderBy(estabelecimento.nome);
  const escreve = pode(s.perfil, "agenda:escrever");
  return (
    <Shell titulo="Cotas de agenda">
      <div className="janela"><div className="space-y-4 p-3 text-[13px]">
        {escreve && <FormCota unidades={unidades} hoje={hojeBrasilia()} />}
        <p className="text-[12px] text-muted">{q.todas === "1" ? "Todas as cotas" : "Cotas vigentes e futuras"} · <a className="text-accent" href={q.todas === "1" ? "/agenda/cotas" : "/agenda/cotas?todas=1"}>{q.todas === "1" ? "só as vigentes" : "ver todas"}</a></p>
        <table className="w-full border-collapse text-[12px]">
          <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary">{["Período", "Origem", "Destino", "Profissional", "Cota", "Usadas", "Saldo", "Regra", ""].map((h) => <th key={h} className="border-b border-hairline px-3 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {cotas.length === 0 && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted">Nenhuma cota</td></tr>}
            {cotas.map((c) => (
              <tr key={c.id} className={`border-b border-hairline ${c.ativa ? "" : "text-muted line-through"}`}>
                <td className="px-1 tabular-nums">{br(c.inicio)} a {br(c.fim)}</td><td className="px-1">{c.origem ?? "Qualquer unidade"}</td><td className="px-1">{c.destino}</td><td className="px-1">{c.profissional ?? "Qualquer"}</td>
                <td className="px-1 text-right tabular-nums">{c.quantidade}</td><td className="px-1 text-right tabular-nums">{c.usado}</td><td className={`px-1 text-right font-semibold tabular-nums ${c.saldo <= 0 ? "text-bad" : "text-ok"}`}>{c.saldo}</td>
                <td className="px-1">{c.bloqueia ? "Bloqueia" : "Só avisa"}</td>
                <td className="px-1">{escreve && <form action={alternarCota} className="flex gap-2"><input type="hidden" name="id" value={c.id} /><button name="acao" value={c.ativa ? "desativar" : "ativar"} className="text-accent hover:underline">{c.ativa ? "Desativar" : "Ativar"}</button><button name="acao" value={c.bloqueia ? "avisar" : "bloquear"} className="text-accent hover:underline">{c.bloqueia ? "Só avisar" : "Bloquear"}</button></form>}</td>
              </tr>))}
          </tbody>
        </table>
      </div></div>
    </Shell>
  );
}
