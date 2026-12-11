import { describe, expect, it } from "vitest";
import { montarPosicao } from "@/lib/integracoes/bnafar/posicao";

const item = { catmat: "BR0267643U0015", tipoProduto: "B", lote: "AV991", validade: "2028-06-30", cnpjFabricante: "12345678000195", quantidade: 15 };
describe("BNAFAR posição de estoque", () => {
  it("monta o formato do sistema antigo", () => {
    const p = montarPosicao("7743246", "2026-12-09", "POS-20261209", [item]);
    expect(p.estabelecimento).toEqual({ cnes: "7743246", tipo: "F" });
    expect(p.itens[0]).toMatchObject({ numero: "BR0267643U0015", tipoProduto: "B", quantidade: 15, iums: [], valorUnitario: 0.01, terminologia: "CATMAT" });
  });
  it("rejeita dados inválidos", () => {
    expect(() => montarPosicao("123", "2026-12-09", "x", [])).toThrow(/CNES/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, catmat: "123" }])).toThrow(/CATMAT/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, cnpjFabricante: "1" }])).toThrow(/CNPJ/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, quantidade: -1 }])).toThrow(/Quantidade/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, valorUnitario: 0 }])).toThrow(/Valor/);
  });
});

import { autenticar, enviar } from "@/lib/integracoes/bnafar/cliente";
describe("BNAFAR cliente", () => {
  it("autentica com Basic e envia com o esquema 'jwt' (Bearer dá 403)", async () => {
    const chamadas: { url: string; headers: Record<string, string> }[] = [];
    const falso = (async (url: string, init: RequestInit) => {
      chamadas.push({ url, headers: init.headers as Record<string, string> });
      return url.includes("jwtauth") ? new Response(JSON.stringify({ access_token: "TOK" })) : new Response(JSON.stringify({ codigoRegistro: 1 }), { status: 200 });
    }) as unknown as typeof fetch;
    const token = await autenticar("homologacao", "u", "s", falso);
    const r = await enviar("homologacao", token, "520547", "posicao-estoque", {}, falso);
    expect(chamadas[0].url).toBe("https://servicoshm.saude.gov.br/jwtauth/auth");
    expect(chamadas[0].headers.Authorization).toBe(`Basic ${Buffer.from("u:s").toString("base64")}`);
    expect(chamadas[1].url).toBe("https://servicoshm.saude.gov.br/bnafar/produto/ibge/520547/posicao-estoque/");
    expect(chamadas[1].headers.Authorization).toBe("jwt TOK");
    expect(r).toMatchObject({ status: 200, ok: true, json: { codigoRegistro: 1 } });
  });
});
