import { describe, expect, it } from "vitest";
import { cpfValido } from "@/lib/domain/cpf";
import { cnsValido } from "@/lib/domain/cns";
import { chaveFonetica } from "@/lib/domain/fonetica";

describe("CPF", () => {
  it("aceita válido com e sem máscara", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("52998224725")).toBe(true);
  });
  it("rejeita dígito errado, repetidos e tamanho", () => {
    expect(cpfValido("52998224726")).toBe(false);
    expect(cpfValido("11111111111")).toBe(false);
    expect(cpfValido("123")).toBe(false);
  });
});

describe("CNS", () => {
  it("valida definitivo e provisório sintéticos (gerados no teste)", () => {
    // provisório: 14 dígitos + último que zera a soma ponderada módulo 11
    const base = "89800000000123";
    const soma = [...base].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    const ultimo = [0,1,2,3,4,5,6,7,8,9].find((d) => (soma + d) % 11 === 0);
    if (ultimo !== undefined) expect(cnsValido(base + ultimo)).toBe(true);
    // definitivo: PIS 12345678901 (dv calculado à mão pela regra oficial)
    const pis = "12345678901";
    let s = [...pis].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    let dv = 11 - (s % 11); if (dv === 11) dv = 0;
    const cns = dv === 10
      ? (() => { s += 2; let d2 = 11 - (s % 11); if (d2 === 11) d2 = 0; return `${pis}001${d2}`; })()
      : `${pis}000${dv}`;
    expect(cnsValido(cns)).toBe(true);
    expect(cnsValido(cns.slice(0, 14) + ((Number(cns[14]) + 1) % 10))).toBe(false);
  });
  it("rejeita prefixo inválido e tamanho", () => {
    expect(cnsValido("300000000000000")).toBe(false);
    expect(cnsValido("1234")).toBe(false);
  });
});

describe("fonética", () => {
  it("equivale grafias próximas", () => {
    expect(chaveFonetica("Maria Conceição")).toBe(chaveFonetica("MARIA CONSEIÇAO"));
    expect(chaveFonetica("Josefa Phelipe")).toBe(chaveFonetica("Jozefa Felipe"));
  });
  it("trata cedilha como S", () => {
    expect(chaveFonetica("Assunção")).toBe(chaveFonetica("Assunsão"));
    expect(chaveFonetica("Conceição")).toBe(chaveFonetica("Conceissão"));
  });
  it("ignora preposições", () => {
    expect(chaveFonetica("Ana da Silva")).toBe(chaveFonetica("Ana Silva"));
  });
});
