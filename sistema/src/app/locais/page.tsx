import { Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { listarLocais } from "@/server/locais";
import { exigir, pode } from "@/server/rbac";
import { removerLocal } from "./actions";
import { FormLocal } from "./Formulario";

export const dynamic = "force-dynamic";

/** Locais de chamada com cor (SIGSS: cor do local no painel de chamado): o painel mostra a cor ao lado do nome do paciente chamado. */
export default async function Locais() {
  const s = await exigirSessao();
  exigir(s.perfil, "fila:ver");
  const locais = await listarLocais(db, comoAtor(s));
  const escreve = pode(s.perfil, "usuario:gerir");
  return (
    <Shell titulo="Locais de chamada">
      <div className="janela"><div className="space-y-4 p-3 text-[13px]">
        {escreve && <FormLocal />}
        <p className="text-[12px] text-muted">O nome precisa ser igual ao digitado na chamada (maiúsculas não importam). Local sem cadastro aparece com a cor padrão.</p>
        <table className="w-full border-collapse text-[12px]">
          <thead><tr className="border-b border-hairline bg-surface-soft text-left text-[12px] font-semibold text-ink-secondary"><th className="px-1">Cor</th><th className="px-1">Local</th><th /></tr></thead>
          <tbody>
            {locais.length === 0 && <tr><td colSpan={3} className="px-3 py-8 text-center text-muted">Nenhum local cadastrado</td></tr>}
            {locais.map((l) => (
              <tr key={l.id} className="border-b border-hairline">
                <td className="px-1"><span aria-label={`Cor ${l.cor}`} className="inline-block h-4 w-8 rounded-lg border border-hairline bg-card" style={{ background: l.cor }} /></td>
                <td className="px-1">{l.nome}</td>
                <td className="px-1">{escreve && <form action={removerLocal}><input type="hidden" name="id" value={l.id} /><button className="text-accent">Excluir</button></form>}</td>
              </tr>))}
          </tbody>
        </table>
      </div></div>
    </Shell>
  );
}
