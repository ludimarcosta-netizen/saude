import { describe, expect, it } from "vitest";
import { lerLayout, lerRegistros } from "@/lib/integracoes/sigtap/parser";
import { montarRequisicaoBundle } from "@/lib/integracoes/rnds/transporte";

describe("SIGTAP", () => {
  it("lê largura fixa dirigida por layout", () => {
    const layout = lerLayout("Coluna,Tamanho,Inicio,Fim,Tipo\nCO_PROCEDIMENTO,10,1,10,VARCHAR2\nNO_PROCEDIMENTO,5,11,15,VARCHAR2");
    expect(lerRegistros("0301010072CONSU\n", layout)[0]).toEqual({ CO_PROCEDIMENTO: "0301010072", NO_PROCEDIMENTO: "CONSU" });
  });
});

describe("RNDS transporte", () => {
  it("monta cabeçalhos do guia e exige token", () => {
    const r = montarRequisicaoBundle({ host: "h", token: "t", cnsProfissional: "123", bundle: {} });
    expect(r.url).toBe("https://h/api/fhir/r4/Bundle");
    expect(r.headers["X-Authorization-Server"]).toBe("Bearer t");
    expect(() => montarRequisicaoBundle({ host: "h", token: "", cnsProfissional: "1", bundle: {} })).toThrow(/Credenciais/);
  });
});
