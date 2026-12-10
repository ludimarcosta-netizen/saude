import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { painel } from "@/server/fila";
import { exigir } from "@/server/rbac";

export const dynamic = "force-dynamic";

/** Painel para TV: atualiza a cada 5 s, sem nome de paciente, sem menu. */
export default async function Painel() {
  const s = await exigirSessao();
  exigir(s.perfil, "fila:ver");
  const p = await painel(db, comoAtor(s));
  const [atual, ...anteriores] = p.chamadas;
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-6 text-center">
      <meta httpEquiv="refresh" content="5" />
      <div aria-live="polite">
        <p className="text-[22px] text-muted">Senha chamada</p>
        <p className="text-[clamp(80px,22vw,260px)] font-semibold leading-none tracking-tight">{atual?.senha ?? "—"}</p>
        <p className="mt-2 text-[clamp(28px,6vw,64px)]">{atual ? `Guichê ${atual.guiche}` : "Aguarde"}</p>
        {anteriores.length > 0 && <p className="mt-10 text-[22px] text-muted">Anteriores: {anteriores.map((c) => `${c.senha} (${c.guiche})`).join(" · ")}</p>}
        <p className="mt-4 text-[18px] text-muted">{p.aguardando} aguardando</p>
      </div>
    </main>
  );
}
