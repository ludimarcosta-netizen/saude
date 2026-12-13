/**
 * Voz dos painéis de chamada por um servidor de síntese neural (VoiceStudio, API compatível com a da OpenAI: POST /v1/audio/speech).
 * Configuração por ambiente: TTS_URL (endereço base; sem ele o painel usa a voz do navegador), TTS_MODELO (padrão "omnivoice"), TTS_VOZ (id da voz) e, se o servidor exigir, TTS_TOKEN
 * (nunca registrado em log). As frases já geradas ficam em memória: a mesma senha e guichê não são sintetizados duas vezes.
 */
export const TEXTO_MAX = 200;
const CACHE_MAX = 300;
const BYTES_MAX = 4 * 1024 * 1024;
const cache = new Map<string, { bytes: Buffer; tipo: string }>();

export const vozConfigurada = () => /^https?:\/\//i.test(process.env.TTS_URL ?? "");

/** Só letras, dígitos, espaço e pontuação comum: o texto vai a um serviço de síntese e é a chave do cache. */
export function textoValido(t: string): string {
  const x = t.replace(/\s+/g, " ").trim();
  if (!x) throw new Error("Texto vazio");
  if (x.length > TEXTO_MAX) throw new Error(`Texto acima de ${TEXTO_MAX} caracteres`);
  if (!/^[\p{L}\p{N} ,.\-!?:;'()]+$/u.test(x)) throw new Error("Texto com caracteres não permitidos");
  return x;
}

export async function sintetizar(texto: string): Promise<{ bytes: Buffer; tipo: string }> {
  if (!vozConfigurada()) throw new Error("Servidor de voz não configurado");
  const t = textoValido(texto);
  const base = process.env.TTS_URL!.replace(/\/+$/, ""), modelo = process.env.TTS_MODELO || "omnivoice", voz = process.env.TTS_VOZ || undefined;
  const chave = `${base}|${modelo}|${voz ?? ""}|${t}`;
  const guardado = cache.get(chave);
  if (guardado) return guardado;
  const r = await fetch(`${base}/v1/audio/speech`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(process.env.TTS_TOKEN ? { Authorization: `Bearer ${process.env.TTS_TOKEN}` } : {}) },
    body: JSON.stringify({ model: modelo, ...(voz ? { voice: voz } : {}), input: t, response_format: "wav" }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => { throw new Error("Servidor de voz indisponível"); });
  if (!r.ok) throw new Error(`Servidor de voz respondeu ${r.status}`);
  const tipo = r.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!tipo.startsWith("audio/")) throw new Error("Resposta do servidor de voz não é áudio");
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > BYTES_MAX) throw new Error("Áudio do servidor de voz fora do tamanho esperado");
  const item = { bytes, tipo };
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(chave, item);
  return item;
}

/** Só para os testes. */
export const limparCacheDeVoz = () => cache.clear();
