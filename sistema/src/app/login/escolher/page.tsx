import { redirect } from "next/navigation";
import { Card } from "@/components/Shell";
import { Badge } from "@/components/ui/primitives";
import { acessosDoUsuario } from "@/server/auth";
import { lerPreSessao } from "@/server/sessao";
import { escolher } from "../actions";

export default async function Escolher() {
  const pre = await lerPreSessao();
  if (!pre) redirect("/login");
  const acessos = await acessosDoUsuario(pre.usuarioId);
  if (acessos.length === 0) redirect("/login");
  return (
    <main className="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <Card>
          <h1 className="text-[22px] font-semibold tracking-tight text-ink">Olá, {pre.nome.split(" ")[0]}</h1>
          <p className="mt-1 mb-5 text-[13px] text-muted">Escolha o estabelecimento e o perfil para iniciar a sessão.</p>
          <form action={escolher} className="space-y-2.5">
            {acessos.map((a) => (
              <button
                key={a.id}
                name="acesso"
                value={a.id}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-hairline bg-card px-4 py-3 text-left transition hover:border-accent hover:bg-accent-soft/40"
              >
                <div>
                  <div className="text-[14px] font-medium text-ink">{a.estabelecimento}</div>
                  <div className="text-[12px] text-muted">Clique para acessar</div>
                </div>
                <Badge variant="accent">{a.perfil}</Badge>
              </button>
            ))}
          </form>
        </Card>
      </div>
    </main>
  );
}
