import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, sessaoValidaNoBanco } from "@/server/auth";
import { gerarLoteAih } from "@/server/aih";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "faturamento:gerar")) return new Response("Acesso negado", { status: 403 });
  const q = new URL(req.url).searchParams;
  const competencia = q.get("competencia") ?? "";
  const lote = Number(q.get("lote") ?? "1");
  if (!Number.isInteger(lote) || lote < 1 || lote > 99999999) return new Response("Lote inválido", { status: 400 });
  try {
    const r = await gerarLoteAih(db, comoAtor(s), competencia, lote);
    if (!r.arquivo) return new Response("Nenhuma AIH completa nesta competência", { status: 404 });
    return new Response(r.arquivo, { headers: { "Content-Type": "text/plain; charset=us-ascii", "Content-Disposition": `attachment; filename="AIH${competencia}.txt"`, "Cache-Control": "no-store" } });
  } catch (e) {
    return new Response(mensagemErroPublica(e, "Erro ao gerar AIH"), { status: 400 });
  }
}
