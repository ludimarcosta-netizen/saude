import { describe, expect, it } from "vitest";
import { falaPaciente, falaSenha, senhaPorExtenso } from "@/lib/domain/fala-painel";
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
  it("paciente por nome e destino: sem ler a inicial; triagem sempre com o destino da triagem", () => {
    expect(falaPaciente("Maria S.", "Consultório 2")).toBe("Maria, Consultório 2.");
    expect(falaPaciente("João", "Sala 3")).toBe("João, Sala 3.");
    expect(falaPaciente("Ana P.", "1", "TRIAGEM")).toBe("Ana, Triagem 1.");
    expect(falaPaciente("Ana P.", "Triagem 2", "TRIAGEM")).toBe("Ana, Triagem 2.");
    expect(falaPaciente("Ana P.", "triagem", "TRIAGEM")).toBe("Ana, triagem.");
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
