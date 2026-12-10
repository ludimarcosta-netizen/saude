import { describe, expect, it } from "vitest";
import { montarPosicao } from "@/lib/integracoes/bnafar/posicao";

const item = { catmat: "BR0267643U0015", tipoProduto: "B", lote: "AV991", validade: "2028-06-30", cnpjFabricante: "12345678000195", quantidade: 15 };
describe("BNAFAR posição de estoque", () => {
  it("monta o formato do sistema antigo", () => {
    const p = montarPosicao("7743246", "2026-12-09", "POS-20261209", [item]);
    expect(p.estabelecimento).toEqual({ cnes: "7743246", tipo: "F" });
    expect(p.itens[0]).toMatchObject({ numero: "BR0267643U0015", tipoProduto: "B", quantidade: 15, iums: [] });
  });
  it("rejeita dados inválidos", () => {
    expect(() => montarPosicao("123", "2026-12-09", "x", [])).toThrow(/CNES/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, catmat: "123" }])).toThrow(/CATMAT/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, cnpjFabricante: "1" }])).toThrow(/CNPJ/);
    expect(() => montarPosicao("7743246", "2026-12-09", "x", [{ ...item, quantidade: -1 }])).toThrow(/Quantidade/);
  });
});
