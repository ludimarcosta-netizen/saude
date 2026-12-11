import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { validarFichaVacinacao, requisicaoEnvioFicha, serializarFichaVacinacao, dadoTransporteVacinacao, montarLoteZip, nomeArquivoEsus, TIPO_DADO_SERIALIZADO,
  ESQ_DADO_TRANSPORTE, ESQ_FICHA_VACINACAO, ESQ_INSTALACAO, ESQ_LOTACAO, ESQ_VACINA_ROW, ESQ_VACINACAO_CHILD, ESQ_VERSAO, type FichaVacinacaoMaster } from "@/lib/integracoes/esus/ledi";
import { desserializar, serializar, type Esquema } from "@/lib/integracoes/esus/thrift";

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.UTC(2026, 11, 10, 15);
const dia = Date.UTC(2026, 11, 10, 12);
const base = (): FichaVacinacaoMaster => ({
  uuidFicha: "0000001-cfdd9b1b-2c4d-4759-b254-76564ec219f3", tpCdsOrigem: 3,
  headerTransport: { profissionalCNS: cns("8980000000012"), cboCodigo_2002: "225142", cnes: "0000001", dataAtendimento: dia, codigoIbgeMunicipio: "5205497" },
  vacinacoes: [{ turno: 1, cpfCidadao: "52998224725", dtNascimento: Date.UTC(1992, 3, 15), sexo: 1, localAtendimento: 1, viajante: false,
    dataHoraInicialAtendimento: dia, dataHoraFinalAtendimento: dia + 600000, stNaoPossuiCpf: false,
    vacinas: [{ imunobiologico: 33, estrategiaVacinacao: 1, dose: 1, lote: "AB-123/4", coRndsFabricante: "X", grupoAtendimento: 1, stRegistroAnterior: false, stPesquisaClinica: false, viaAdministracao: 1, localAplicacao: 1 }] }],
});

describe("LEDI ficha de vacinação", () => {
  it("aceita ficha conforme", () => expect(validarFichaVacinacao(base(), agora)).toEqual([]));
  it("exige tpCdsOrigem=3 e rejeita CNS+CPF juntos", () => {
    const f = base(); f.tpCdsOrigem = 1; f.vacinacoes[0].cnsCidadao = cns("8980000000099");
    const e = validarFichaVacinacao(f, agora);
    expect(e).toContain("tpCdsOrigem deve ser 3");
    expect(e.some((x) => x.includes("não ambos"))).toBe(true);
  });
  it("regras de registro anterior e lote", () => {
    const f = base(); const v = f.vacinacoes[0].vacinas[0]; v.lote = "a b"; v.stRegistroAnterior = true;
    const e = validarFichaVacinacao(f, agora);
    expect(e.some((x) => x.includes("dataRegistroAnterior obrigatória"))).toBe(true);
    expect(e.some((x) => x.includes("grupoAtendimento proibido"))).toBe(true);
    expect(e.some((x) => x.includes("lote com caracteres inválidos"))).toBe(true);
  });
  it("monta requisições da API e nome do arquivo; serialização travada", () => {
    expect(requisicaoEnvioFicha("https://pec", "abc", new Uint8Array()).url).toBe("https://pec/api/v1/recebimento/ficha");
    expect(nomeArquivoEsus("u")).toBe("u.esus");
    expect(TIPO_DADO_SERIALIZADO.vacinacao).toBe(14);
  });
  it("não serializa ficha inválida", () => {
    const f = base(); f.tpCdsOrigem = 1;
    expect(() => serializarFichaVacinacao(f, agora)).toThrow(/Ficha inválida/);
  });
});

describe("Thrift TBinaryProtocol", () => {
  it("bytes exatos da especificação: struct {1: string 'ab'}", () => {
    const b = serializar({ x: { id: 1, t: "string" } }, { x: "ab" });
    expect([...b]).toEqual([0x0b, 0x00, 0x01, 0, 0, 0, 2, 0x61, 0x62, 0x00]);
  });
  it("bytes exatos: i64, bool, i32 e lista de i64", () => {
    const b = serializar({ a: { id: 1, t: "i64" }, b: { id: 2, t: "bool" }, c: { id: 3, t: "i32" }, d: { id: 4, t: "list", e: "i64" } }, { a: 1, b: true, c: -1, d: [2] });
    expect([...b]).toEqual([10, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 2, 0, 2, 1, 8, 0, 3, 255, 255, 255, 255, 15, 0, 4, 10, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 0]);
  });
  it("bytes exatos: double (tipo 4, IEEE 754 big-endian) e round-trip", () => {
    const b = serializar({ t: { id: 7, t: "double" } }, { t: 36.5 });
    expect([...b]).toEqual([4, 0, 7, 0x40, 0x42, 0x40, 0, 0, 0, 0, 0, 0]);
    expect(desserializar({ t: { id: 7, t: "double" } }, b)).toEqual({ t: 36.5 });
  });
  it("round-trip da ficha de vacinação e do DadoTransporte (com ficha embutida)", () => {
    const f = base();
    const bytes = serializarFichaVacinacao(f, agora);
    const volta = desserializar(ESQ_FICHA_VACINACAO, bytes) as unknown as FichaVacinacaoMaster;
    expect(volta.uuidFicha).toBe(f.uuidFicha);
    expect(volta.vacinacoes[0].vacinas[0].lote).toBe("AB-123/4");
    expect(volta.headerTransport.dataAtendimento).toBe(dia);
    const inst = { contraChave: "Saude Chapadao - 0.1", uuidInstalacao: "UUID-1", cpfOuCnpj: "52998224725", nomeOuRazaoSocial: "Teste" };
    const dt = dadoTransporteVacinacao(f, { remetente: inst, originadora: inst, versaoFicha: { major: 8, minor: 4, revision: 0 } }, 7, agora);
    const t = desserializar(ESQ_DADO_TRANSPORTE, dt);
    expect(t.tipoDadoSerializado).toBe(14);
    expect(t.numLote).toBe(7);
    expect(t.cnesDadoSerializado).toBe("0000001");
    expect(desserializar(ESQ_FICHA_VACINACAO, t.dadoSerializado as Uint8Array).uuidFicha).toBe(f.uuidFicha);
  });
  it("lote ZIP contém <uuid>.esus", () => {
    const f = base();
    const inst = { contraChave: "x", uuidInstalacao: "u", cpfOuCnpj: "52998224725", nomeOuRazaoSocial: "T" };
    const dt = dadoTransporteVacinacao(f, { remetente: inst, originadora: inst, versaoFicha: { major: 8, minor: 4, revision: 0 } }, 0, agora);
    const arquivos = unzipSync(montarLoteZip([{ uuid: f.uuidFicha, dadoTransporte: dt }]));
    expect(Object.keys(arquivos)).toEqual([`${f.uuidFicha}.esus`]);
    expect(arquivos[`${f.uuidFicha}.esus`]).toEqual(dt);
  });
});

// Conformidade com o IDL oficial. Defina ESUS_IDL_DIR=<clone de laboratoriobridge/esusaps-integracao>/thrift
// (o repositório oficial não declara licença, então os arquivos não são copiados para este projeto).
const IDL = process.env.ESUS_IDL_DIR;
function lerStructs(arquivo: string): Record<string, Record<number, string>> {
  const txt = readFileSync(arquivo, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out: Record<string, Record<number, string>> = {};
  for (const m of txt.matchAll(/struct\s+(\w+)\s*\{([\s\S]*?)\n\}/g)) {
    const campos: Record<number, string> = {};
    for (const f of m[2].matchAll(/(\d+)\s*:\s*(?:required|optional)?\s*([\w.<>]+)\s+\w+/g)) campos[Number(f[1])] = f[2];
    out[m[1]] = campos;
  }
  return out;
}
const ehTipo: Record<string, (t: string) => boolean> = {
  bool: (t) => t === "bool", i32: (t) => t === "i32", i64: (t) => t === "i64", string: (t) => t === "string", binary: (t) => t === "binary",
  struct: (t) => /^[\w.]+Thrift$/.test(t), list: (t) => t.startsWith("list<"),
};
describe.skipIf(!IDL || !existsSync(IDL ?? ""))("conformidade com o IDL oficial do LEDI", () => {
  const dir = IDL ?? "";
  const nomes: [string, Esquema, string, string][] = [
    ["VacinaRowThrift", ESQ_VACINA_ROW, "layout-ras/thrift/ficha_vacinacao.thrift", "VacinaRowThrift"],
    ["FichaVacinacaoChildThrift", ESQ_VACINACAO_CHILD, "layout-ras/thrift/ficha_vacinacao.thrift", "FichaVacinacaoChildThrift"],
    ["FichaVacinacaoMasterThrift", ESQ_FICHA_VACINACAO, "layout-ras/thrift/ficha_vacinacao.thrift", "FichaVacinacaoMasterThrift"],
    ["UnicaLotacaoHeaderThrift", ESQ_LOTACAO, "layout-ras/thrift/common.thrift", "UnicaLotacaoHeaderThrift"],
    ["DadoTransporteThrift", ESQ_DADO_TRANSPORTE, "layout-camada-transport/thrift/dado_transporte.thrift", "DadoTransporteThrift"],
    ["DadoInstalacaoThrift", ESQ_INSTALACAO, "layout-camada-transport/thrift/dado_transporte.thrift", "DadoInstalacaoThrift"],
    ["VersaoThrift", ESQ_VERSAO, "layout-camada-transport/thrift/dado_transporte.thrift", "VersaoThrift"],
  ];
  for (const [nome, esq, arquivo, struct] of nomes) {
    it(`${nome}: todo campo do esquema existe no IDL com mesmo id e tipo`, () => {
      const idl = lerStructs(path.join(dir, arquivo))[struct];
      expect(idl, `struct ${nome} não encontrada no IDL`).toBeTruthy();
      for (const [campo, def] of Object.entries(esq)) {
        const t = idl[def.id];
        expect(t, `${nome}.${campo} (id ${def.id}) ausente no IDL`).toBeTruthy();
        expect(ehTipo[def.t](t), `${nome}.${campo}: tipo ${def.t} x IDL ${t}`).toBe(true);
      }
    });
  }
});
