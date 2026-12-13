import { describe, expect, it } from "vitest";
import { rotuloSE, semanaEpidemiologica } from "@/lib/domain/semana-epi";

describe("semana epidemiológica (domingo a sábado; SE 1 contém 4 de janeiro)", () => {
  it("datas de referência, inclusive a virada do ano e anos com 53 semanas", () => {
    expect(semanaEpidemiologica("2026-01-04")).toEqual({ ano: 2026, semana: 1 });
    expect(semanaEpidemiologica("2026-01-01")).toEqual({ ano: 2025, semana: 53 }); // quinta: ainda na última semana de 2025
    expect(semanaEpidemiologica("2025-01-01")).toEqual({ ano: 2025, semana: 1 }); // a SE 1 de 2025 começa em 29/12/2024
    expect(semanaEpidemiologica("2024-12-29")).toEqual({ ano: 2025, semana: 1 });
    expect(semanaEpidemiologica("2024-12-28")).toEqual({ ano: 2024, semana: 52 });
    expect(semanaEpidemiologica("2020-12-31")).toEqual({ ano: 2020, semana: 53 });
    expect(semanaEpidemiologica("2026-12-12")).toEqual({ ano: 2026, semana: 49 });
    expect(rotuloSE("2026-12-12")).toBe("SE 49/2026");
  });
  it("a semana vai de domingo a sábado e recusa data inválida", () => {
    expect(semanaEpidemiologica("2026-03-01").semana).toBe(semanaEpidemiologica("2026-03-07").semana); // domingo a sábado
    expect(semanaEpidemiologica("2026-03-08").semana).toBe(semanaEpidemiologica("2026-03-07").semana + 1);
    expect(() => semanaEpidemiologica("12/12/2026")).toThrow(/inválida/);
  });
});
