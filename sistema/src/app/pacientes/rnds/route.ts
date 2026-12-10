import { db } from "@/db/client";
import { comoAtor } from "@/server/auth";
import { buscarCidadaoNaRnds } from "@/server/consulta-rnds";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s) return Response.json({ erro: "Não autenticado" }, { status: 401 });
  if (!pode(s.perfil, "cidadao:ler")) return Response.json({ erro: "Acesso negado" }, { status: 403 });
  const id = (new URL(req.url).searchParams.get("id") ?? "").replace(/\D/g, "");
  try {
    const r = await buscarCidadaoNaRnds(db, comoAtor(s), id);
    return r ? Response.json(r, { headers: { "Cache-Control": "no-store" } }) : Response.json({ erro: "Não encontrado na RNDS" }, { status: 404 });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Erro" }, { status: 400 });
  }
}
