import { db } from "@/db/client";
import { comoAtor } from "@/server/auth";
import { cabecalhoDoAmbiente, gerarBpaCompetencia, gerarBpaConsolidadoCompetencia } from "@/server/faturamento";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "faturamento:gerar")) return new Response("Acesso negado", { status: 403 });
  const q = new URL(req.url).searchParams;
  const competencia = q.get("competencia") ?? "";
  const consolidado = q.get("tipo") === "C";
  try {
    const r = await (consolidado ? gerarBpaConsolidadoCompetencia : gerarBpaCompetencia)(db, comoAtor(s), competencia, cabecalhoDoAmbiente());
    if (!r.arquivo) return new Response("Nenhuma linha válida para esta competência", { status: 404 });
    return new Response(r.arquivo, { headers: { "Content-Type": "text/plain; charset=us-ascii", "Content-Disposition": `attachment; filename="BPA${consolidado ? "C" : "I"}${competencia}.txt"`, "Cache-Control": "no-store" } });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : "Erro", { status: 400 });
  }
}
