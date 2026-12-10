import { describe, expect, it } from "vitest";
import { campoControle, gerarBpaConsolidado, gerarBpaIndividualizado, type CabecalhoBpa, type LinhaBpaC, type LinhaBpaI } from "@/lib/integracoes/bpa/bpai";

const h: CabecalhoBpa = { competencia: "202612", orgaoResponsavel: "Secretaria Municipal de Saúde", sigla: "SMS", cgcCpf: "07729810000122", orgaoDestino: "Secretaria Estadual de Saude de Goias", destinoIndicador: "E", versao: "0.1.0" };
const c: LinhaBpaC = { cnes: "0000001", competencia: "202612", cbo: "225125", procedimento: "0301010072", idade: 35, quantidade: 12 };
const i: LinhaBpaI = { cnes: "0000001", competencia: "202612", cnsProfissional: "898000000000010", cbo: "225125", dataAtendimento: "20261210", procedimento: "0301010072",
  cnsPaciente: "898000000000029", sexo: "F", ibgeResidencia: "520549", cid: "R51", idade: 34, quantidade: 1, nomePaciente: "Joana Conceição de Teste", nascimento: "19920415", raca: "03", numero: "10", bairro: "Centro", ine: "0000406465" };

describe("BPA — layout oficial DATASUS", () => {
  it("cabeçalho tem 132 colunas (com CRLF) e campos nas posições do layout", () => {
    const linhaH = gerarBpaConsolidado(h, [c]).split("\r\n")[0] + "\r\n";
    expect(linhaH).toHaveLength(132);
    expect(linhaH.slice(0, 2)).toBe("01");
    expect(linhaH.slice(2, 7)).toBe("#BPA#");
    expect(linhaH.slice(7, 13)).toBe("202612"); // 008–013
    expect(linhaH.slice(13, 19)).toBe("000001"); // linhas 014–019
    expect(linhaH.slice(19, 25)).toBe("000001"); // folhas 020–025
    expect(linhaH.slice(29, 59)).toBe("SECRETARIA MUNICIPAL DE SAUDE "); // 030–059
    expect(linhaH.slice(59, 65)).toBe("SMS   "); // 060–065
    expect(linhaH.slice(65, 79)).toBe("07729810000122"); // 066–079
    expect(linhaH.slice(119, 120)).toBe("E"); // 120
    expect(linhaH.slice(120, 130)).toBe("0.1.0     "); // 121–130
    expect(linhaH.slice(130)).toBe("\r\n");
  });
  it("BPA-C: 50 colunas e posições (cnes 003–009, cbo 016–021, pa 027–036, qt 040–045, org 046–048)", () => {
    const l = gerarBpaConsolidado(h, [c]).split("\r\n")[1] + "\r\n";
    expect(l).toHaveLength(50);
    expect(l.slice(0, 2)).toBe("02");
    expect(l.slice(2, 9)).toBe("0000001");
    expect(l.slice(9, 15)).toBe("202612");
    expect(l.slice(15, 21)).toBe("225125");
    expect(l.slice(21, 24)).toBe("001");
    expect(l.slice(24, 26)).toBe("01");
    expect(l.slice(26, 36)).toBe("0301010072");
    expect(l.slice(36, 39)).toBe("035");
    expect(l.slice(39, 45)).toBe("000012");
    expect(l.slice(45, 48)).toBe("BPA");
  });
  it("BPA-I: 353 colunas e posições-chave", () => {
    const l = gerarBpaIndividualizado(h, [i]).split("\r\n")[1] + "\r\n";
    expect(l).toHaveLength(353);
    expect(l.slice(0, 2)).toBe("03");
    expect(l.slice(15, 30)).toBe("898000000000010"); // cnsmed 016–030
    expect(l.slice(36, 44)).toBe("20261210"); // dtaten 037–044
    expect(l.slice(44, 47)).toBe("001"); // folha 045–047
    expect(l.slice(49, 59)).toBe("0301010072"); // pa 050–059
    expect(l.slice(59, 74)).toBe("898000000000029"); // cnspac 060–074
    expect(l.slice(74, 75)).toBe("F"); // sexo 075
    expect(l.slice(75, 81)).toBe("520549"); // ibge 076–081
    expect(l.slice(81, 85)).toBe("R51 "); // cid 082–085
    expect(l.slice(85, 88)).toBe("034"); // idade 086–088
    expect(l.slice(88, 94)).toBe("000001"); // qt 089–094
    expect(l.slice(109, 112)).toBe("BPA"); // org 110–112
    expect(l.slice(112, 142)).toBe("JOANA CONCEICAO DE TESTE      "); // nome 113–142
    expect(l.slice(142, 150)).toBe("19920415"); // dtnasc 143–150
    expect(l.slice(150, 152)).toBe("03"); // raca 151–152
    expect(l.slice(242, 247)).toBe("10   "); // numero 243–247
    expect(l.slice(328, 338)).toBe("0000406465"); // ine 329–338
    expect(l.slice(338, 349)).toBe("           "); // cpf 339–349 (vazio: CNS informado)
    expect(l.slice(351)).toBe("\r\n");
  });
  it("campo de controle: (soma código+quantidade) mod 1111 + 1111, no domínio 1111..2221", () => {
    expect(campoControle([{ procedimento: "0301010072", quantidade: 12 }])).toBe(((301010072 + 12) % 1111) + 1111);
    const ctrl = Number(gerarBpaConsolidado(h, [c]).slice(25, 29));
    expect(ctrl).toBeGreaterThanOrEqual(1111);
    expect(ctrl).toBeLessThanOrEqual(2221);
  });
  it("folhas: BPA-C 20 linhas por folha; contagens do cabeçalho", () => {
    const f = gerarBpaConsolidado(h, Array.from({ length: 21 }, () => c));
    expect(f.slice(13, 19)).toBe("000021");
    expect(f.slice(19, 25)).toBe("000002");
    expect(f.split("\r\n")[21].slice(21, 26)).toBe("00201"); // 21ª linha: folha 002, seq 01
  });
  it("rejeita CNS e CPF juntos, CNES inválido e idade fora do intervalo", () => {
    expect(() => gerarBpaIndividualizado(h, [{ ...i, cpfPaciente: "52998224725" }])).toThrow(/não ambos/);
    expect(() => gerarBpaConsolidado(h, [{ ...c, cnes: "123" }])).toThrow(/cnes/);
    expect(() => gerarBpaConsolidado(h, [{ ...c, idade: 131 }])).toThrow(/idade/);
  });
});
