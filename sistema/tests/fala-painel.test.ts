import { describe, expect, it } from "vitest";
import { falaSenha, senhaPorExtenso } from "@/lib/domain/fala-painel";
import { notaDaVoz } from "@/components/PainelVivo";

describe("fala das chamadas do painel", () => {
  it("senha por extenso, letra e dígitos separados", () => {
    expect(senhaPorExtenso("N002")).toBe("ene, zero, zero, dois");
    expect(senhaPorExtenso(" p015 ")).toBe("pê, zero, um, cinco");
    expect(senhaPorExtenso("N-9")).toBe("ene, -, nove");
  });
  it("frase completa; guichê de um dígito vira palavra, número maior e nome ficam", () => {
    expect(falaSenha("N002", "1")).toBe("Senha ene, zero, zero, dois. Guichê um.");
    expect(falaSenha("P120", "12")).toBe("Senha pê, um, dois, zero. Guichê 12.");
    expect(falaSenha("N001", "Triagem")).toBe("Senha ene, zero, zero, um. Guichê Triagem.");
  });
  it("escolha da voz: neural e Google vencem as antigas; pt-PT e outros idiomas perdem", () => {
    const v = (name: string, lang: string) => ({ name, lang });
    const nota = (n: string, l: string) => notaDaVoz(v(n, l));
    expect(nota("Microsoft Francisca Online (Natural) - Portuguese (Brazil)", "pt-BR")).toBeGreaterThan(nota("Microsoft Maria - Portuguese (Brazil)", "pt-BR"));
    expect(nota("Google português do Brasil", "pt-BR")).toBeGreaterThan(nota("Microsoft Maria - Portuguese (Brazil)", "pt-BR"));
    expect(nota("Microsoft Maria - Portuguese (Brazil)", "pt-BR")).toBeGreaterThan(nota("Microsoft Daniel - Portuguese (Brazil)", "pt-BR"));
    expect(nota("Microsoft Helia - Portuguese (Portugal)", "pt-PT")).toBeLessThan(nota("Microsoft Daniel - Portuguese (Brazil)", "pt-BR"));
    expect(nota("Microsoft Zira - English (United States)", "en-US")).toBe(-1);
  });
});
