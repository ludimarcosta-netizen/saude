import { describe, expect, it } from "vitest";
import { gerarArquivoAih, gerarRegistroAih, LAYOUT_AIH, TAMANHO_REGISTRO_AIH } from "@/lib/integracoes/aih/sisaih01";

// Posições conferidas manualmente no layout oficial (competência 07/2026), independentes da tabela do código.
const fatia = (l: string, ini: number, fim: number) => l.slice(ini - 1, fim);

describe("SISAIH01: registro 01/03/05 (1800 colunas)", () => {
  const l = gerarRegistroAih({
    NU_AIH: "5226000000012", CNES_HOSP: "2382512", MUN_HOSP: "520547", IDENT_AIH: "01", ESPEC_AIH: "03", MOD_INTERN: "02",
    DT_EMISSAO: "20261201", DT_INTERN: "20261202", DT_SAIDA: "20261205", PROC_SOLICITADO: "0303010010", PROC_REALIZADO: "0303010010",
    DIAG_PRIN: "J189", NM_PACIENTE: "José da Silva", DT_NASC_PAC: "19700101", SEXO_PAC: "M", NU_CNS: "898066616250808",
    LOGR_PAC: "Rua das Flores", UF_PAC: "GO", COD_PROCED_1: "0303010010", QTD_PROCED_1: 1, DIAG_SEC_1: "I10", DIAG_SEC_1_CLASS: "1",
  });
  it("tem exatamente 1800 colunas e a tabela de layout cobre todas, sem lacuna", () => {
    expect(l).toHaveLength(TAMANHO_REGISTRO_AIH);
    let fim = 0;
    for (const [, ini, tam] of LAYOUT_AIH) { expect(ini).toBe(fim + 1); fim = ini + tam - 1; }
    expect(fim).toBe(1800);
  });
  it("campos nas colunas oficiais", () => {
    expect(fatia(l, 31, 37)).toBe("2382512");
    expect(fatia(l, 38, 43)).toBe("520547");
    expect(fatia(l, 44, 56)).toBe("5226000000012");
    expect(fatia(l, 57, 58)).toBe("01");
    expect(fatia(l, 59, 60)).toBe("03");
    expect(fatia(l, 106, 107)).toBe("02");
    expect(fatia(l, 137, 144)).toBe("20261201");
    expect(fatia(l, 145, 152)).toBe("20261202");
    expect(fatia(l, 153, 160)).toBe("20261205");
    expect(fatia(l, 161, 170)).toBe("0303010010");
    expect(fatia(l, 172, 181)).toBe("0303010010");
    expect(fatia(l, 250, 253)).toBe("J189");
    expect(fatia(l, 269, 338)).toBe("JOSE DA SILVA".padEnd(70, " "));
    expect(fatia(l, 339, 346)).toBe("19700101");
    expect(fatia(l, 347, 347)).toBe("M");
    expect(fatia(l, 502, 516)).toBe("898066616250808");
    expect(fatia(l, 631, 632)).toBe("GO");
  });
  it("bloco de procedimentos: 9 ocorrências de 79 colunas a partir da coluna 664", () => {
    // 1ª ocorrência: IN_PROF(1) IDENT_PROF(15) CBO(6) IN_EQUIPE(1) IN_SERVICO(1) IDENT_SERVICO(14) IN_EXECUTOR(1) IDENT_EXECUTOR(15) COD_PROCED(10) QTD(3) ...
    expect(fatia(l, 664 + 54, 664 + 63)).toBe("0303010010");
    expect(fatia(l, 664 + 64, 664 + 66)).toBe("001");
    // 2ª ocorrência começa 79 colunas depois
    expect(fatia(l, 664 + 79 + 54, 664 + 79 + 63)).toBe("0000000000");
    expect(fatia(l, 1375 - 3, 1374)).toBe("000"); // fim do 9º bloco (CLASSIFICACAO)
  });
  it("diagnósticos secundários a partir da coluna 1591", () => {
    expect(fatia(l, 1591, 1594)).toBe("I10 ");
    expect(fatia(l, 1595, 1595)).toBe("1");
  });
  it("rejeita campo inexistente, valor longo, não numérico e caractere inválido", () => {
    expect(() => gerarRegistroAih({ INEXISTENTE: "1" })).toThrow(/inexistente/);
    expect(() => gerarRegistroAih({ CNES_HOSP: "12345678" })).toThrow(/excede/);
    expect(() => gerarRegistroAih({ CNES_HOSP: "ABC" })).toThrow(/dígitos/);
    expect(() => gerarRegistroAih({ NM_PACIENTE: "Fulano @ Tal" })).toThrow(/não permitidos/);
    expect(() => gerarRegistroAih({ NM_PACIENTE: "A".repeat(71) })).toThrow(/excede/);
  });
  it("arquivo: registros de 1800 colunas separados por CRLF", () => {
    const f = gerarArquivoAih([l, l]);
    expect(f.split("\r\n")).toHaveLength(3);
    expect(f.length).toBe(2 * 1802);
    expect(() => gerarArquivoAih(["curto"])).toThrow(/1800/);
  });
});

import { numeroAihValido } from "@/server/aih";
describe("número da AIH (regra confirmada na consistência oficial)", () => {
  it("DV módulo 11 e 5º dígito diferente de 0", () => {
    expect(numeroAihValido("5226100000022")).toBe(true);
    expect(numeroAihValido("5226100000100")).toBe(true); // resto 10 vira 0
    expect(numeroAihValido("5226100000019")).toBe(false);
    expect(numeroAihValido("5226000000012")).toBe(false);
    expect(numeroAihValido("123")).toBe(false);
  });
});
