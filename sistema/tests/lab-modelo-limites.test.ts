import { afterAll, describe, expect, it } from "vitest";

process.loadEnvFile(".env");

describe("limites numéricos da referência do laboratório (importação do SIGSS)", () => {
  afterAll(async () => { (await import("@/db/client")).pool.end(); });
  it("lê o script 'mín;máx' do SIGSS, com lado aberto, e cai para o texto 'x a y'; qualitativo fica sem limite", async () => {
    const { limites } = await import("../scripts/migrar-lab-modelo");
    expect(limites("40 a 474 U/L", "40;474")).toEqual({ minimo: 40, maximo: 474 });
    expect(limites("até 5", ";5")).toEqual({ minimo: null, maximo: 5 });
    expect(limites("acima de 40", "40;")).toEqual({ minimo: 40, maximo: null });
    expect(limites("0,26 a 0,42 mg/dL", "0,26;0,42")).toEqual({ minimo: 0.26, maximo: 0.42 });
    expect(limites("4,6 A 6,2%", null)).toEqual({ minimo: 4.6, maximo: 6.2 });
    expect(limites("NÃO REAGENTE", "NAO REAGENTE")).toEqual({ minimo: null, maximo: null });
    expect(limites("NEGATIVO", null)).toEqual({ minimo: null, maximo: null });
  });
});
