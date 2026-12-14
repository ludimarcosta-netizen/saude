import { redirect } from "next/navigation";
import { Card } from "@/components/Shell";
import { acessosDoUsuario } from "@/server/auth";
import { lerPreSessao } from "@/server/sessao";
import { escolher } from "../actions";

export default async function Escolher() {
  const pre = await lerPreSessao();
  if (!pre) redirect("/login");
  const acessos = await acessosDoUsuario(pre.usuarioId);
  if (acessos.length === 0) redirect("/login");
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <Card className="w-full max-w-sm">
        <h1 className="mb-1 text-[28px] font-semibold">Olá, {pre.nome.split(" ")[0]}</h1>
        <p className="mb-4 text-muted">Escolha o estabelecimento e o perfil.</p>
        <form action={escolher} className="space-y-2">
          {acessos.map((a) => (
            <button key={a.id} name="acesso" value={a.id} className="w-full rounded-xl bg-black/[.06] px-4 py-3 text-left hover:bg-black/10">
              <div className="font-medium">{a.estabelecimento}</div><div className="text-[14px] text-muted">{a.perfil}</div></button>))}
        </form>
      </Card>
    </main>
  );
}
