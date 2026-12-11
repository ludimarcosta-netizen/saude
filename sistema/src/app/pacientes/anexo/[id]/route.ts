import { z } from "zod";
import { db } from "@/db/client";
import { comoAtor } from "@/server/auth";
import { lerAnexo } from "@/server/anexo";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const s = await lerSessao();
  if (!s) return Response.json({ erro: "Não autenticado" }, { status: 401 });
  if (!pode(s.perfil, "prontuario:ler")) return Response.json({ erro: "Acesso negado" }, { status: 403 });
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return Response.json({ erro: "Anexo inválido" }, { status: 400 });
  try {
    const { a, bytes, mime } = await lerAnexo(db, comoAtor(s), id.data);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": mime, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(a.nome)}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" } });
  } catch {
    return Response.json({ erro: "Anexo não encontrado" }, { status: 404 });
  }
}
