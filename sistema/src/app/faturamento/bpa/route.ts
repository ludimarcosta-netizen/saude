import { createHash } from "node:crypto";
import { db } from "@/db/client";
import { envioIntegracao } from "@/db/schema";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, sessaoValidaNoBanco } from "@/server/auth";
import { cabecalhoDoAmbiente, gerarBpaCompetencia, gerarBpaConsolidadoCompetencia } from "@/server/faturamento";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "faturamento:gerar")) return new Response("Acesso negado", { status: 403 });
  const q = new URL(req.url).searchParams;
  const competencia = q.get("competencia") ?? "";
  const consolidado = q.get("tipo") === "C";
  try {
    const r = await (consolidado ? gerarBpaConsolidadoCompetencia : gerarBpaCompetencia)(db, comoAtor(s), competencia, cabecalhoDoAmbiente());
    if (!r.arquivo) return new Response("Nenhuma linha válida para esta competência", { status: 404 });
    // Trilha de cada arquivo entregue ao operador: competência, unidade, linhas, pendências e impressão digital (evita enviar duas vezes sem perceber).
    const ator = comoAtor(s);
    await db.insert(envioIntegracao).values({
      sistema: "BPA", modo: "arquivo", referencia: `${consolidado ? "C" : "I"}:${competencia}:${ator.estabelecimentoId}`, status: "GERADO",
      payload: { usuarioId: ator.usuarioId, linhas: r.linhas, pendencias: r.problemas.length, sha256: createHash("sha256").update(r.arquivo).digest("hex") },
    });
    return new Response(r.arquivo, { headers: { "Content-Type": "text/plain; charset=us-ascii", "Content-Disposition": `attachment; filename="BPA${consolidado ? "C" : "I"}${competencia}.txt"`, "Cache-Control": "no-store" } });
  } catch (e) {
    return new Response(mensagemErroPublica(e, "Erro ao gerar BPA"), { status: 400 });
  }
}
