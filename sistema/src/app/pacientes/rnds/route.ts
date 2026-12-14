import { z } from "zod";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, sessaoValidaNoBanco } from "@/server/auth";
import { buscarCidadaoNaRnds } from "@/server/consulta-rnds";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

const corpoSchema = z.object({ id: z.string().transform((v) => v.replace(/\D/g, "")) });

export async function GET() {
  return Response.json(
    { erro: "Use POST com corpo JSON { id } para não expor CPF/CNS em URL." },
    { status: 405, headers: { Allow: "POST" } },
  );
}

export async function POST(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return Response.json({ erro: "Não autenticado" }, { status: 401 });
  if (!pode(s.perfil, "cidadao:ler")) return Response.json({ erro: "Acesso negado" }, { status: 403 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ erro: "JSON inválido" }, { status: 400 });
  }
  const parsed = corpoSchema.safeParse(body);
  if (!parsed.success) return Response.json({ erro: "Informe id (CPF ou CNS)" }, { status: 400 });
  try {
    const r = await buscarCidadaoNaRnds(db, comoAtor(s), parsed.data.id);
    return r
      ? Response.json(r, { headers: { "Cache-Control": "no-store" } })
      : Response.json({ erro: "Não encontrado na RNDS" }, { status: 404 });
  } catch (e) {
    return Response.json({ erro: mensagemErroPublica(e, "Erro na consulta RNDS") }, { status: 400 });
  }
}
