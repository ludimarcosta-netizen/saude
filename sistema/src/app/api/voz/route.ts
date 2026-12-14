import { db } from "@/db/client";
import { sessaoValidaNoBanco } from "@/server/auth";
import { verificarRateLimit } from "@/server/rate-limit";
import { pode } from "@/server/rbac";
import { lerSessao } from "@/server/sessao";
import { sintetizar, textoValido, vozConfigurada } from "@/server/voz";

/** Áudio da chamada do painel: GET /api/voz?t=<texto>. Exige sessão válida e permissão fila:ver. */
export async function GET(req: Request) {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) return Response.json({ erro: "Não autenticado" }, { status: 401 });
  if (!pode(s.perfil, "fila:ver")) return Response.json({ erro: "Acesso negado" }, { status: 403 });
  const rl = verificarRateLimit(`voz:${s.usuarioId}`, 60, 60_000);
  if (!rl.permitido) return Response.json({ erro: "Muitas requisições de voz. Aguarde um momento." }, { status: 429 });
  if (!vozConfigurada()) return Response.json({ erro: "Servidor de voz não configurado" }, { status: 404 });
  let texto: string;
  try {
    texto = textoValido(new URL(req.url).searchParams.get("t") ?? "");
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Texto inválido" }, { status: 400 });
  }
  try {
    const { bytes, tipo } = await sintetizar(texto);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": tipo, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return Response.json({ erro: "Servidor de voz indisponível" }, { status: 502 });
  }
}
