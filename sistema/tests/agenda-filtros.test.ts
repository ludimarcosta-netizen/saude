import { describe, expect, it } from "vitest";
import { anosCompletos, filtrarEOrdenar, type LinhaFiltravel } from "@/lib/domain/agenda-filtros";

const dia = "2026-12-13";
const L = (hora: string, nome: string, nascimento: string, sexo = "F", status = "AGENDADO", profissional = "Dra. B", risco: string | null = null): LinhaFiltravel => ({ hora, nome, nascimento, sexo, status, profissional, risco });
const linhas = [
  L("09:00", "Carlos", "2025-12-14", "M", "CONSULTADO", "Dra. B"),       // 11 meses (0 anos)
  L("08:00", "Ana", "2024-12-13", "F", "CHEGOU", "Dr. A", "URGENTE"),     // faz 2 anos hoje
  L("10:00", "bruno", "1966-12-13", "M", "FALTOU", "Dr. A", "NORMAL"),    // faz 60 anos hoje
  L("08:00", "Zeca", "1966-12-14", "M", "AGENDADO", "Dr. A"),             // 59 anos (faz 60 amanhã)
];

describe("filtros avançados e ordenação da agenda", () => {
  it("anos completos: aniversário no dia conta, véspera não", () => {
    expect(anosCompletos("2024-12-13", dia)).toBe(2);
    expect(anosCompletos("2024-12-14", dia)).toBe(1);
    expect(anosCompletos("2025-12-14", dia)).toBe(0);
    expect(anosCompletos("1966-12-14", dia)).toBe(59);
    expect(anosCompletos("1966-12-13", dia)).toBe(60);
  });
  it("idade mínima e máxima são inclusivas; sexo filtra; parâmetro inválido é ignorado", () => {
    expect(filtrarEOrdenar(linhas, dia, { idadeMin: "60" }).map((l) => l.nome)).toEqual(["bruno"]);
    expect(filtrarEOrdenar(linhas, dia, { idadeMax: "2" }).map((l) => l.nome)).toEqual(["Ana", "Carlos"]);
    expect(filtrarEOrdenar(linhas, dia, { idadeMin: "2", idadeMax: "59" }).map((l) => l.nome)).toEqual(["Ana", "Zeca"]);
    expect(filtrarEOrdenar(linhas, dia, { sexo: "M" }).map((l) => l.nome)).toEqual(["Zeca", "Carlos", "bruno"]);
    expect(filtrarEOrdenar(linhas, dia, { idadeMin: "abc", idadeMax: "-1", sexo: "X" })).toHaveLength(4);
    expect(filtrarEOrdenar(linhas, dia, { idadeMin: "70" })).toEqual([]);
  });
  it("ordena por hora (padrão, desempate pelo nome), nome sem diferenciar maiúscula, profissional, situação e risco", () => {
    expect(filtrarEOrdenar(linhas, dia, {}).map((l) => l.nome)).toEqual(["Ana", "Zeca", "Carlos", "bruno"]);
    expect(filtrarEOrdenar(linhas, dia, { ordem: "NOME" }).map((l) => l.nome)).toEqual(["Ana", "bruno", "Carlos", "Zeca"]);
    expect(filtrarEOrdenar(linhas, dia, { ordem: "PROFISSIONAL" }).map((l) => l.nome)).toEqual(["Ana", "Zeca", "bruno", "Carlos"]);
    expect(filtrarEOrdenar(linhas, dia, { ordem: "SITUACAO" }).map((l) => l.status)).toEqual(["AGENDADO", "CHEGOU", "CONSULTADO", "FALTOU"]);
    expect(filtrarEOrdenar(linhas, dia, { ordem: "RISCO" }).map((l) => l.nome)).toEqual(["Ana", "bruno", "Zeca", "Carlos"]); // sem risco por último
    expect(filtrarEOrdenar(linhas, dia, { ordem: "XYZ" }).map((l) => l.nome)).toEqual(["Ana", "Zeca", "Carlos", "bruno"]); // ordem inválida: hora
    expect(linhas.map((l) => l.nome)).toEqual(["Carlos", "Ana", "bruno", "Zeca"]); // não altera a entrada
  });
});
