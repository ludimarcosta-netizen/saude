import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import {
  dadoTransporteAtendimentoIndividual, ESQ_ATENDIMENTO_INDIVIDUAL_CHILD, ESQ_ATENDIMENTO_INDIVIDUAL_MASTER, ESQ_LOTACAO_SIMPLES, ESQ_PROBLEMA_CONDICAO,
  ESQ_VARIAS_LOTACOES, serializarFichaAtendimentoIndividual, validarFichaAtendimentoIndividual, type FichaAtendimentoIndividual,
} from "@/lib/integracoes/esus/atendimento-individual";

const agora = Date.UTC(2026, 11, 10, 15);
const base = (): FichaAtendimentoIndividual => ({
  uuidFicha: "11111111-2222-3333-4444-555555555555", tpCdsOrigem: 3,
  headerTransport: { lotacaoFormPrincipal: { profissionalCNS: "708604155363490", cboCodigo_2002: "225125", cnes: "7743246" }, dataAtendimento: Date.UTC(2026, 11, 9, 12), codigoIbgeMunicipio: "5205471" },
  atendimentosIndividuais: [{ cns: "700208459877224", dataNascimento: Date.UTC(1989, 2, 15), localDeAtendimento: 1, sexo: 0, turno: 1, tipoAtendimento: 2,
    dataHoraInicialAtendimento: Date.UTC(2026, 11, 9, 12, 5), dataHoraFinalAtendimento: Date.UTC(2026, 11, 9, 12, 25), problemasCondicoes: [{ cid10: "K35.8", situacao: 1 }] }],
});

describe("ficha de atendimento individual (LEDI)", () => {
  it("ficha válida serializa e volta idêntica", () => {
    expect(validarFichaAtendimentoIndividual(base(), agora)).toEqual([]);
    const b = serializarFichaAtendimentoIndividual(base(), agora);
    const r = desserializar(ESQ_ATENDIMENTO_INDIVIDUAL_MASTER, b) as unknown as FichaAtendimentoIndividual;
    expect(r.uuidFicha).toBe(base().uuidFicha);
    expect(r.atendimentosIndividuais[0].cns).toBe("700208459877224");
    expect(r.atendimentosIndividuais[0].problemasCondicoes?.[0].cid10).toBe("K35.8");
  });
  it("gera DadoTransporte tipo 4", () => {
    const inst = { remetente: { contraChave: "Saude - 0.1", uuidInstalacao: "u", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, originadora: { contraChave: "Saude - 0.1", uuidInstalacao: "u", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, versaoFicha: { major: 8, minor: 7, revision: 5 } };
    expect(dadoTransporteAtendimentoIndividual(base(), inst, 0, agora).length).toBeGreaterThan(100);
  });
  it("rejeita fichas fora das regras", () => {
    const f = base();
    f.atendimentosIndividuais[0].cpfCidadao = "11144477735";
    expect(validarFichaAtendimentoIndividual(f, agora).join()).toMatch(/CNS ou CPF, não ambos/);
    const g = base(); g.atendimentosIndividuais[0].turno = 9; g.atendimentosIndividuais[0].tipoAtendimento = 3; g.atendimentosIndividuais[0].problemasCondicoes = [{ cid10: "XX" }];
    const e = validarFichaAtendimentoIndividual(g, agora).join();
    expect(e).toMatch(/turno/); expect(e).toMatch(/tipoAtendimento/); expect(e).toMatch(/CID-10/);
    const h = base(); h.headerTransport.lotacaoFormPrincipal.cnes = "12"; h.tpCdsOrigem = 1;
    expect(() => serializarFichaAtendimentoIndividual(h, agora)).toThrow(/cnes/);
  });
});

const IDL = process.env.ESUS_IDL_DIR;
function lerStructs(arquivo: string): Record<string, Record<number, string>> {
  const txt = readFileSync(arquivo, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Record<string, Record<number, string>> = {};
  for (const m of txt.matchAll(/struct\s+(\w+)\s*\{([\s\S]*?)\n\}/g)) {
    const c: Record<number, string> = {};
    for (const f of m[2].matchAll(/(\d+)\s*:\s*(?:required|optional)?\s*([\w.<>]+)\s+\w+/g)) c[Number(f[1])] = f[2];
    out[m[1]] = c;
  }
  return out;
}
describe.skipIf(!IDL || !existsSync(IDL ?? ""))("conformidade com o IDL oficial (atendimento individual)", () => {
  const dir = IDL ?? "";
  const tipo = (t: string) => ({ bool: "bool", i32: "i32", i64: "i64", string: "string", binary: "binary" } as Record<string, string>)[t];
  const casos: [string, Record<string, { id: number; t: string }>, string, string][] = [
    ["FichaAtendimentoIndividualChildThrift", ESQ_ATENDIMENTO_INDIVIDUAL_CHILD, "ficha_atendimento_individual.thrift", "layout-ras/thrift"],
    ["FichaAtendimentoIndividualMasterThrift", ESQ_ATENDIMENTO_INDIVIDUAL_MASTER, "ficha_atendimento_individual.thrift", "layout-ras/thrift"],
    ["VariasLotacoesHeaderThrift", ESQ_VARIAS_LOTACOES, "common.thrift", "layout-ras/thrift"],
    ["LotacaoHeaderThrift", ESQ_LOTACAO_SIMPLES, "common.thrift", "layout-ras/thrift"],
    ["ProblemaCondicaoThrift", ESQ_PROBLEMA_CONDICAO, "common.thrift", "layout-ras/thrift"],
  ];
  for (const [nome, esq, arq, sub] of casos) {
    it(nome, () => {
      const idl = lerStructs(`${dir}/${sub}/${arq}`)[nome];
      expect(idl, `struct ${nome} no IDL`).toBeDefined();
      for (const [campo, c] of Object.entries(esq)) {
        const real = idl[c.id];
        expect(real, `${nome}.${campo} (id ${c.id}) existe no IDL`).toBeDefined();
        if (c.t === "struct") expect(real).toMatch(/^[\w.]+Thrift$/);
        else if (c.t === "list") expect(real.startsWith("list<")).toBe(true);
        else expect(real, `${nome}.${campo}`).toBe(tipo(c.t));
      }
    });
  }
});
