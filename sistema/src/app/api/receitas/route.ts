import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { receitasParaDispensacao } from "@/server/estoque";
import { exigir } from "@/server/rbac";

export async function GET(req: Request) {
  const s = await exigirSessao();
  exigir(s.perfil, "estoque:ler");
  const url = new URL(req.url);
  const cidadaoId = (url.searchParams.get("cidadaoId") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(cidadaoId)) {
    return NextResponse.json({ erro: "cidadaoId inválido" }, { status: 400 });
  }
  const lista = await receitasParaDispensacao(db, comoAtor(s), cidadaoId);
  return NextResponse.json(lista, { headers: { "Cache-Control": "private, no-store" } });
}
