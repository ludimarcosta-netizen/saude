import { and, asc, eq, ilike, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { produto } from "@/db/schema";
import { sessaoValidaNoBanco } from "@/server/auth";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "estoque:ler") && !pode(s.perfil, "prontuario:escrever")) {
    return new Response("Sem permissão", { status: 403 });
  }

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length > 80) return new Response("Termo muito longo", { status: 400 });
  if (q.length < 2) return Response.json([]);

  const itens = await db
    .select({
      id: produto.id,
      nome: produto.nome,
      concentracao: produto.concentracao,
      unidade: produto.unidade,
      controlado: produto.controlado,
    })
    .from(produto)
    .where(and(eq(produto.ativo, true), isNull(produto.excluidoEm), ilike(produto.nome, `%${q}%`)))
    .orderBy(asc(produto.nome))
    .limit(15);

  return Response.json(itens, { headers: { "Cache-Control": "private, max-age=30" } });
}
