import { z } from "zod";
import { db } from "@/db/client";
import { comoAtor } from "@/server/auth";
import { lerFoto } from "@/server/foto";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const s = await lerSessao();
  if (!s) return Response.json({ erro: "Não autenticado" }, { status: 401 });
  if (!pode(s.perfil, "cidadao:ler")) return Response.json({ erro: "Acesso negado" }, { status: 403 });
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return Response.json({ erro: "Paciente inválido" }, { status: 400 });
  try {
    const { bytes, mime } = await lerFoto(db, comoAtor(s), id.data);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ erro: "Foto não encontrada" }, { status: 404 });
  }
}
