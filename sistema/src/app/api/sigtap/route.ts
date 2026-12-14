import { asc, ilike, like, or } from "drizzle-orm";
import { db } from "@/db/client";
import { sigtapProcedimento } from "@/db/schema";
import { sessaoValidaNoBanco } from "@/server/auth";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "prontuario:ler") && !pode(s.perfil, "lab:solicitar") && !pode(s.perfil, "agenda:escrever")) {
    return new Response("Sem permissão", { status: 403 });
  }

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length > 80) return new Response("Termo muito longo", { status: 400 });
  if (q.length < 2) return Response.json([]);

  const soDigitos = /^\d+$/.test(q);
  const cond = soDigitos ? like(sigtapProcedimento.codigo, `${q}%`) : or(ilike(sigtapProcedimento.nome, `%${q}%`), like(sigtapProcedimento.codigo, `${q}%`));

  const itens = await db
    .select({ codigo: sigtapProcedimento.codigo, nome: sigtapProcedimento.nome })
    .from(sigtapProcedimento)
    .where(cond)
    .orderBy(asc(sigtapProcedimento.nome))
    .limit(15);

  return Response.json(itens, { headers: { "Cache-Control": "private, max-age=30" } });
}
