import { describe, expect, it } from "vitest";
import { buscarEstabelecimentosDoMunicipio, lerEstabelecimentos } from "@/lib/integracoes/cnes/api";

describe("CNES (API aberta do Ministério da Saúde)", () => {
  it("converte a resposta: CNES com 7 dígitos, nome fantasia e tipo", () => {
    const r = lerEstabelecimentos({ estabelecimentos: [
      { codigo_cnes: 2382512, nome_fantasia: "CENTRO DE SAUDE", codigo_tipo_unidade: 2 },
      { codigo_cnes: "865427", nome_fantasia: null, nome_razao_social: "EMPRESA LTDA", codigo_tipo_unidade: 22 },
    ] });
    expect(r).toEqual([{ cnes: "2382512", nome: "CENTRO DE SAUDE", tipo: "UBS" }, { cnes: "0865427", nome: "EMPRESA LTDA", tipo: "OUTROS" }]);
  });
  it("rejeita resposta fora do formato e município inválido", async () => {
    expect(() => lerEstabelecimentos({ x: 1 })).toThrow();
    await expect(buscarEstabelecimentosDoMunicipio("52")).rejects.toThrow(/6 dígitos/);
  });
  it("erro HTTP da API vira erro explícito", async () => {
    await expect(buscarEstabelecimentosDoMunicipio("520547", (async () => new Response("", { status: 503 })) as never)).rejects.toThrow(/503/);
  });
  it("API real devolve os estabelecimentos do município", async () => {
    const r = await buscarEstabelecimentosDoMunicipio("520547");
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((e) => /^\d{7}$/.test(e.cnes))).toBe(true);
  }, 30000);
});
