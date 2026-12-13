import { describe, expect, it } from "vitest";
import { avaliarRegras, dentroDaFaixa, idadeCompleta, type Faixa, type Regra } from "@/lib/domain/regras-vacinais";

const f = (ia: number, im: number, id: number, fa: number, fm: number, fd: number): Faixa => ({ iniAnos: ia, iniMeses: im, iniDias: id, fimAnos: fa, fimMeses: fm, fimDias: fd });
const MAIS_2M_A_6A = f(0, 2, 0, 6, 11, 29);
const R = (dose: string, o: Partial<Regra> = {}): Regra => ({ dose, faixa: MAIS_2M_A_6A, diasAprazamento: null, doseAprazamento: null, minDiasDoseAnterior: null, ...o });
const base = { nascimento: "2026-01-10", aplicadaEm: "2026-04-10", anterioresMesmoImuno: [] as string[], incompativeis: [] as { nome: string; aplicadaEm: string; minDias: number }[] };

describe("regras vacinais (puras)", () => {
  it("idade completa em anos, meses e dias, com empréstimo do mês anterior", () => {
    expect(idadeCompleta("2026-01-10", "2026-04-10")).toEqual({ anos: 0, meses: 3, dias: 0 });
    expect(idadeCompleta("2026-01-31", "2026-03-01")).toEqual({ anos: 0, meses: 1, dias: 1 }); // fev/2026 tem 28 dias
    expect(idadeCompleta("2020-02-29", "2024-02-28")).toEqual({ anos: 3, meses: 11, dias: 30 });
    expect(idadeCompleta("1990-05-20", "2026-05-20")).toEqual({ anos: 36, meses: 0, dias: 0 });
  });
  it("faixa com início e fim inclusivos", () => {
    expect(dentroDaFaixa({ anos: 0, meses: 2, dias: 0 }, MAIS_2M_A_6A)).toBe(true);
    expect(dentroDaFaixa({ anos: 0, meses: 1, dias: 30 }, MAIS_2M_A_6A)).toBe(false);
    expect(dentroDaFaixa({ anos: 6, meses: 11, dias: 29 }, MAIS_2M_A_6A)).toBe(true);
    expect(dentroDaFaixa({ anos: 7, meses: 0, dias: 0 }, MAIS_2M_A_6A)).toBe(false);
    expect(dentroDaFaixa({ anos: 80, meses: 3, dias: 1 }, f(0, 6, 0, 999, 12, 30))).toBe(true);
  });
  it("sem regra para o imunobiológico: nenhum aviso e nenhum aprazamento", () => {
    expect(avaliarRegras({ ...base, dose: "D1", regras: [] })).toEqual({ avisos: [], aprazamento: null });
  });
  it("dose não prevista e idade fora da faixa viram avisos", () => {
    expect(avaliarRegras({ ...base, dose: "D3", regras: [R("D1"), R("D2")] }).avisos[0]).toMatch(/dose D3 não está prevista/);
    expect(avaliarRegras({ ...base, nascimento: "2026-03-20", dose: "D1", regras: [R("D1")] }).avisos[0]).toMatch(/fora da faixa prevista para a dose D1/);
    expect(avaliarRegras({ ...base, dose: "D1", regras: [R("D1")] }).avisos).toEqual([]);
  });
  it("aprazamento: data e dose seguintes quando a regra define; só da regra válida para a idade", () => {
    const regras = [R("D1", { diasAprazamento: 60, doseAprazamento: "D2" }), R("D1", { faixa: f(7, 0, 0, 999, 12, 30), diasAprazamento: 30, doseAprazamento: "D2" })];
    expect(avaliarRegras({ ...base, dose: "D1", regras }).aprazamento).toEqual({ data: "2026-06-09", dose: "D2" });
  });
  it("intervalo mínimo desde a dose anterior: avisa abaixo do mínimo, aceita no limite, ignora dose posterior", () => {
    const regras = [R("D2", { minDiasDoseAnterior: 30 })];
    expect(avaliarRegras({ ...base, dose: "D2", regras, anterioresMesmoImuno: ["2026-03-20"] }).avisos[0]).toMatch(/Intervalo de 21 dia\(s\).*mínimo é 30/);
    expect(avaliarRegras({ ...base, dose: "D2", regras, anterioresMesmoImuno: ["2026-03-11"] }).avisos).toEqual([]); // 30 dias exatos
    expect(avaliarRegras({ ...base, dose: "D2", regras, anterioresMesmoImuno: ["2026-05-01"] }).avisos).toEqual([]); // posterior à aplicação
    expect(avaliarRegras({ ...base, dose: "D2", regras, anterioresMesmoImuno: [] }).avisos).toEqual([]); // sem dose anterior
  });
  it("incompatibilidade: avisa dentro do intervalo mínimo e não depois dele nem para data futura", () => {
    const inc = (aplicadaEm: string) => [{ nome: "Febre amarela", aplicadaEm, minDias: 30 }];
    expect(avaliarRegras({ ...base, dose: "D1", regras: [], incompativeis: inc("2026-04-01") }).avisos[0]).toMatch(/Incompatível com Febre amarela aplicada há 9 dia/);
    expect(avaliarRegras({ ...base, dose: "D1", regras: [], incompativeis: inc("2026-03-11") }).avisos).toEqual([]);
    expect(avaliarRegras({ ...base, dose: "D1", regras: [], incompativeis: inc("2026-05-01") }).avisos).toEqual([]);
  });
});
