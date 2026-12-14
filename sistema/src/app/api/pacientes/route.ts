import { db } from "@/db/client";
import { comoAtor, sessaoValidaNoBanco } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "cidadao:ler")) return new Response("Sem permissão", { status: 403 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length > 80) return new Response("Termo muito longo", { status: 400 });
  if (q.length < 2) return Response.json([]);

  const lista = await buscarCidadaos(db, comoAtor(s), q);
  const itens = lista.slice(0, 15).map((p) => ({
    id: p.id,
    nome: p.nome,
    nascimento: p.nascimento,
    cpf: p.cpf,
    cns: p.cns,
    nomeMae: p.nomeMae,
  }));
  return Response.json(itens, { headers: { "Cache-Control": "private, max-age=30" } });
}
