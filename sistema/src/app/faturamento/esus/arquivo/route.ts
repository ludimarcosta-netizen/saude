import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { instalacaoDoAmbiente } from "@/lib/integracoes/esus/instalacao";
import { comoAtor, sessaoValidaNoBanco } from "@/server/auth";
import { gerarLoteAtendimentoIndividual } from "@/server/esus";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";

export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return new Response("Não autenticado", { status: 401 });
  if (!pode(s.perfil, "faturamento:gerar")) return new Response("Acesso negado", { status: 403 });
  const q = new URL(req.url).searchParams;
  const de = q.get("de") ?? "", ate = q.get("ate") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(de) || !/^\d{4}-\d{2}-\d{2}$/.test(ate) || de > ate) return new Response("Período inválido", { status: 400 });
  try {
    const { ibge, instalacao } = instalacaoDoAmbiente();
    const r = await gerarLoteAtendimentoIndividual(db, comoAtor(s), { de: new Date(`${de}T00:00:00-03:00`), ate: new Date(`${ate}T23:59:59-03:00`), ibge, instalacao });
    if (!r.arquivo) return new Response("Nenhuma ficha completa neste período", { status: 404 });
    return new Response(Buffer.from(r.arquivo), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="esus-atendimento-individual-${de}_${ate}.zip"`, "Cache-Control": "no-store" } });
  } catch (e) {
    return new Response(mensagemErroPublica(e, "Erro ao gerar lote e-SUS"), { status: 400 });
  }
}
