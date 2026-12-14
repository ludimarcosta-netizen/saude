import { describe, expect, it } from "vitest";
import { limitesLab } from "@/lib/domain/limites-lab";

describe("limites numéricos da referência do laboratório (importação do SIGSS)", () => {
  it("lê o script 'mín;máx' do SIGSS, com lado aberto, e cai para o texto 'x a y'; qualitativo fica sem limite", () => {
    expect(limitesLab("40 a 474 U/L", "40;474")).toEqual({ minimo: 40, maximo: 474 });
    expect(limitesLab("até 5", ";5")).toEqual({ minimo: null, maximo: 5 });
    expect(limitesLab("acima de 40", "40;")).toEqual({ minimo: 40, maximo: null });
    expect(limitesLab("0,26 a 0,42 mg/dL", "0,26;0,42")).toEqual({ minimo: 0.26, maximo: 0.42 });
    expect(limitesLab("4,6 A 6,2%", null)).toEqual({ minimo: 4.6, maximo: 6.2 });
    expect(limitesLab("NÃO REAGENTE", "NAO REAGENTE")).toEqual({ minimo: null, maximo: null });
    expect(limitesLab("NEGATIVO", null)).toEqual({ minimo: null, maximo: null });
  });
});
