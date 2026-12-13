import { db } from "@/db/client";
import { comoAtor } from "@/server/auth";
import { buscarCiap } from "@/server/catalogo-diagnostico";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

/** Busca no catálogo para o autocompletar dos formulários: exige sessão e leitura de prontuário; devolve só código e descrição. */
export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "prontuario:ler")) return Response.json([]);
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (q.length > 60) return new Response("Termo muito longo", { status: 400 });
  return Response.json(await buscarCiap(db, comoAtor(s), q), { headers: { "Cache-Control": "private, max-age=60" } });
}
