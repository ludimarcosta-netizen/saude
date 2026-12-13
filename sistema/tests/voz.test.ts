import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { limparCacheDeVoz, sintetizar, textoValido, vozConfigurada } from "@/server/voz";

const WAV = Buffer.from("RIFF\u0000\u0000\u0000\u0000WAVEfmt ", "latin1");
const ENV = ["TTS_URL", "TTS_MODELO", "TTS_VOZ", "TTS_TOKEN"] as const;

describe("voz dos painéis por servidor de síntese", () => {
  let srv: Server, porta = 0;
  const pedidos: { corpo: Record<string, unknown>; auth: string | undefined }[] = [];
  let modo: "ok" | "erro" | "texto" = "ok";
  const salvo = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
  beforeAll(async () => {
    srv = createServer((req: IncomingMessage, res) => {
      let b = ""; req.on("data", (c) => (b += c));
      req.on("end", () => {
        pedidos.push({ corpo: JSON.parse(b || "{}"), auth: req.headers.authorization });
        if (req.url !== "/v1/audio/speech" || req.method !== "POST") { res.writeHead(404).end(); return; }
        if (modo === "erro") { res.writeHead(500).end("falha"); return; }
        if (modo === "texto") { res.writeHead(200, { "Content-Type": "text/html" }).end("<html>"); return; }
        res.writeHead(200, { "Content-Type": "audio/wav" }).end(WAV);
      });
    });
    await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
    porta = (srv.address() as AddressInfo).port;
  });
  afterAll(async () => { await new Promise((ok) => srv.close(ok)); for (const k of ENV) { if (salvo[k] === undefined) delete process.env[k]; else process.env[k] = salvo[k]; } });
  beforeEach(() => { pedidos.length = 0; modo = "ok"; limparCacheDeVoz(); Object.assign(process.env, { TTS_URL: `http://127.0.0.1:${porta}/`, TTS_MODELO: "modelo-x", TTS_VOZ: "voz-1", TTS_TOKEN: "segredo" }); });

  it("sem TTS_URL (ou com endereço que não é http) não está configurado e não chama a rede", async () => {
    delete process.env.TTS_URL;
    expect(vozConfigurada()).toBe(false);
    await expect(sintetizar("Voz ativada")).rejects.toThrow(/não configurado/);
    process.env.TTS_URL = "ftp://x"; expect(vozConfigurada()).toBe(false);
    expect(pedidos).toHaveLength(0);
  });

  it("envia modelo, voz e texto no formato da API, com o token; devolve o áudio e guarda em cache", async () => {
    expect(vozConfigurada()).toBe(true);
    const r = await sintetizar("  Senha ene, zero, zero, dois.   Guichê um. ");
    expect([r.tipo, r.bytes.equals(WAV)]).toEqual(["audio/wav", true]);
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].corpo).toMatchObject({ model: "modelo-x", voice: "voz-1", input: "Senha ene, zero, zero, dois. Guichê um." }); // espaços normalizados
    expect(pedidos[0].auth).toBe("Bearer segredo");
    await sintetizar("Senha ene, zero, zero, dois. Guichê um.");
    expect(pedidos).toHaveLength(1); // a mesma frase vem do cache
    await sintetizar("Senha ene, zero, zero, três. Guichê um.");
    expect(pedidos).toHaveLength(2);
  });

  it("sem token e sem voz, não manda cabeçalho nem campo vazio; o modelo padrão é omnivoice", async () => {
    delete process.env.TTS_TOKEN; delete process.env.TTS_VOZ; delete process.env.TTS_MODELO;
    await sintetizar("Teste");
    expect(pedidos[0].auth).toBeUndefined();
    expect(pedidos[0].corpo).toEqual({ model: "omnivoice", input: "Teste", response_format: "wav" });
  });

  it("recusa texto vazio, grande ou com caracteres perigosos antes de ir à rede", async () => {
    expect(() => textoValido("   ")).toThrow(/vazio/);
    expect(() => textoValido("x".repeat(201))).toThrow(/acima de 200/);
    expect(() => textoValido("<script>alert(1)</script>")).toThrow(/não permitidos/);
    expect(textoValido("Maria da Silva, consultório 2.")).toBe("Maria da Silva, consultório 2.");
    await expect(sintetizar("a<b")).rejects.toThrow(/não permitidos/);
    expect(pedidos).toHaveLength(0);
  });

  it("falha do servidor, resposta que não é áudio e servidor fora do ar viram erro e não ficam em cache", async () => {
    modo = "erro";
    await expect(sintetizar("Falha")).rejects.toThrow(/respondeu 500/);
    modo = "texto";
    await expect(sintetizar("Falha")).rejects.toThrow(/não é áudio/);
    modo = "ok";
    await expect(sintetizar("Falha")).resolves.toBeTruthy(); // depois de erro, tenta de novo (nada foi guardado)
    process.env.TTS_URL = "http://127.0.0.1:1"; limparCacheDeVoz();
    await expect(sintetizar("Fora do ar")).rejects.toThrow(/indisponível/);
  });
});
