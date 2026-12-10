import { describe, expect, it } from "vitest";
import { instalacaoDoAmbiente } from "@/lib/integracoes/esus/instalacao";

const env = { ESUS_IBGE: "5205471", ESUS_CNPJ: "12.345.678/0001-95", ESUS_RAZAO_SOCIAL: "Fundo Municipal de Saúde" };
describe("instalação e-SUS do ambiente", () => {
  it("monta com UUID estável e CNPJ só com dígitos", () => {
    const a = instalacaoDoAmbiente(env), b = instalacaoDoAmbiente(env);
    expect(a.instalacao.remetente.uuidInstalacao).toBe(b.instalacao.remetente.uuidInstalacao);
    expect(a.instalacao.remetente.uuidInstalacao).toMatch(/^[0-9a-f-]{36}$/);
    expect(a.instalacao.remetente.cpfOuCnpj).toBe("12345678000195");
  });
  it("exige as três variáveis", () => {
    expect(() => instalacaoDoAmbiente({ ...env, ESUS_IBGE: "123" })).toThrow(/ESUS_IBGE/);
    expect(() => instalacaoDoAmbiente({ ...env, ESUS_CNPJ: "" })).toThrow(/ESUS_CNPJ/);
    expect(() => instalacaoDoAmbiente({ ...env, ESUS_RAZAO_SOCIAL: "" })).toThrow(/ESUS_RAZAO/);
  });
});
