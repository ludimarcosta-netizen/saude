import { describe, expect, it } from "vitest";
import { montarDispensacao, montarEntrada, montarSaida } from "@/lib/integracoes/bnafar/movimentos";

const item = { codigoOrigem: "1", catmat: "BR0267643U0015", tipoProduto: "B", lote: "AV991", validade: "2028-06-30", cnpjFabricante: "12345678000195", quantidade: 2 };
describe("BNAFAR movimentos", () => {
  it("monta saída e entrada no layout do sistema antigo", () => {
    const s = montarSaida("2438410", { codigoOrigem: "x", estabelecimentoDestino: "2382512", dataSaida: "2026-12-11", tipoSaida: "S-TR" }, [item]);
    expect(s.itens[0]).toMatchObject({ numero: "BR0267643U0015", terminologia: "CATMAT", valorUnitario: 0.01 });
    expect(montarEntrada("2438410", { codigoOrigem: "x", cnesCnpjDistribuidor: "2438410", dataEntrada: "2026-12-11", numeroDocumento: "x", tipoEntrada: "E-T" }, [item]).caracterizacao.tipoEntrada).toBe("E-T");
  });
  it("monta dispensação com paciente e prescritor", () => {
    const d = montarDispensacao("2438410", { codigoOrigem: "x", dataDispensacao: "2026-12-11" }, { cpf: "52998224725", altura: 170, peso: 70 }, [{ ...item, cid10: "Z51.9", prescritor: { cns: "704608141532822", cpf: "52998224725", cnes: "2438410" } }]);
    expect(d.itens[0]).toMatchObject({ cid10: "Z51.9", profissionalPrescritor: { cnesEstabelecimentoPrescritor: "2438410" } });
  });
  it("rejeita entradas inválidas", () => {
    expect(() => montarSaida("2438410", { codigoOrigem: "x", estabelecimentoDestino: "2382512", dataSaida: "2026-12-11", tipoSaida: "S-TR" }, [])).toThrow(/1 a 100/);
    expect(() => montarSaida("2438410", { codigoOrigem: "x", estabelecimentoDestino: "2382512", dataSaida: "2026-12-11", tipoSaida: "S-TR" }, [{ ...item, quantidade: 0 }])).toThrow(/Quantidade/);
    expect(() => montarDispensacao("2438410", { codigoOrigem: "x", dataDispensacao: "2026-12-11" }, { cpf: "111", altura: 1, peso: 1 }, [])).toThrow(/CPF/);
  });
});
