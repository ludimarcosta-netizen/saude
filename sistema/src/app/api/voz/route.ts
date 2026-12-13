import { sintetizar, textoValido, vozConfigurada } from "@/server/voz";
import { lerSessao } from "@/server/sessao";

/** Áudio da chamada do painel: GET /api/voz?t=<texto>. Exige sessão; 404 sem servidor de voz configurado (o painel usa a voz do navegador); 502 se ele falhar. */
export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s) return Response.json({ erro: "Não autenticado" }, { status: 401 });
  if (!vozConfigurada()) return Response.json({ erro: "Servidor de voz não configurado" }, { status: 404 });
  let texto: string;
  try { texto = textoValido(new URL(req.url).searchParams.get("t") ?? ""); } catch (e) { return Response.json({ erro: e instanceof Error ? e.message : "Texto inválido" }, { status: 400 }); }
  try {
    const { bytes, tipo } = await sintetizar(texto);
    return new Response(new Uint8Array(bytes), { headers: { "Content-Type": tipo, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return Response.json({ erro: "Servidor de voz indisponível" }, { status: 502 });
  }
}
