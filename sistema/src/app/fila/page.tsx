import { Card, Shell } from "@/components/Shell";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { painel } from "@/server/fila";
import { exigir, pode } from "@/server/rbac";
import { FormChamar, FormEmitir, FormEncerrar } from "./Formularios";

export default async function Fila() {
  const s = await exigirSessao();
  exigir(s.perfil, "fila:ver");
  const p = await painel(db, comoAtor(s));
  return (
    <Shell titulo="Fila de atendimento">
      {pode(s.perfil, "fila:emitir") && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Recepção</h2><FormEmitir /></Card>}
      {pode(s.perfil, "fila:chamar") && <Card className="mb-6"><h2 className="mb-3 text-[17px] font-semibold">Guichê</h2><FormChamar />
        {p.chamadas.length > 0 && <ul className="mt-4 divide-y divide-hairline text-[14px]">{p.chamadas.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-2"><span><span className="font-medium">{c.senha}</span> · guichê {c.guiche}</span><FormEncerrar id={c.id} /></li>))}</ul>}</Card>}
      <Card><p className="text-[15px]">{p.aguardando} aguardando{p.proximas.length > 0 && <span className="text-muted"> · próximas: {p.proximas.join(", ")}</span>}</p>
        <a href="/painel" className="mt-2 inline-block text-[14px] text-accent">Abrir painel de chamada</a></Card>
    </Shell>
  );
}
