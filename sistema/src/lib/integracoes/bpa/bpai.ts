/**
 * Gerador do arquivo de importação do BPA Magnético (BPA-C e BPA-I).
 * Fonte: DATASUS, "Layout_Exportacao_BPA.pdf" (ftp://arpoador.datasus.gov.br/siasus/Documentos/BPA/, 09/07/2026),
 * "Layout da interface texto do BPA e do SIA". Posições conferidas campo a campo no documento.
 * Premissa NÃO documentada: textos são gravados em MAIÚSCULAS sem acento (ASCII), por segurança com o importador.
 */
export const BPA_LAYOUT_CONFERIDO = true;

const num = (v: number | string, tam: number, nome: string): string => {
  const s = String(v).replace(/\D/g, "");
  if (s.length === 0 && v !== 0 && v !== "0") throw new Error(`${nome}: valor numérico obrigatório`);
  if (s.length > tam) throw new Error(`${nome}: excede ${tam} dígitos`);
  return s.padStart(tam, "0");
};
const numOuBranco = (v: number | string | undefined, tam: number, nome: string): string =>
  v === undefined || v === "" ? " ".repeat(tam) : num(v, tam, nome);
const ascii = (s: string): string => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase().replace(/[^\x20-\x7E]/g, " ");
const alfa = (v: string | undefined, tam: number, nome: string): string => {
  const s = ascii(v ?? "");
  if (s.length > tam) throw new Error(`${nome}: excede ${tam} caracteres`);
  return s.padEnd(tam, " ");
};
const CRLF = "\r\n";

export interface CabecalhoBpa {
  competencia: string; // AAAAMM
  orgaoResponsavel: string; // até 30
  sigla: string; // até 6
  cgcCpf: string; // CNPJ/CPF do prestador ou órgão
  orgaoDestino: string; // até 40
  destinoIndicador: "M" | "E";
  versao: string; // até 10
}

export interface LinhaBpaC {
  cnes: string; // 7
  competencia: string; // AAAAMM
  cbo: string; // 6
  procedimento: string; // 10 (com dígito verificador)
  idade: number; // 0–130
  quantidade: number;
  origem?: string; // padrão "BPA"
}

export interface LinhaBpaI {
  cnes: string;
  competencia: string;
  cnsProfissional: string; // 15
  cbo: string;
  dataAtendimento: string; // AAAAMMDD
  procedimento: string;
  cnsPaciente?: string; // CNS OU CPF, nunca ambos
  cpfPaciente?: string;
  sexo: "M" | "F";
  ibgeResidencia?: string; // 6
  cid?: string;
  idade: number;
  quantidade: number;
  caraterAtendimento?: string;
  numeroAutorizacao?: string;
  origem?: string;
  nomePaciente: string;
  nascimento: string; // AAAAMMDD
  raca?: string;
  etnia?: string;
  nacionalidade?: string;
  servico?: string;
  classificacao?: string;
  equipeSeq?: string;
  equipeArea?: string;
  cnpjOpm?: string;
  cep?: string;
  logradouro?: string;
  endereco?: string;
  complemento?: string;
  numero?: string;
  bairro?: string;
  telefone?: string;
  email?: string;
  ine?: string;
  situacaoRua?: "S" | "N";
  semCpf?: "S" | "N";
}

const FOLHA_C = 20; // prd-seq BPA-C: 01..20
const FOLHA_I = 99; // prd-seq BPA-I: 01..99

/** Campo de controle: (soma de código do procedimento + quantidade) mod 1111, mais 1111. Domínio 1111..2221. */
export function campoControle(itens: { procedimento: string; quantidade: number }[]): number {
  const soma = itens.reduce((a, i) => a + Number(i.procedimento) + i.quantidade, 0);
  return (soma % 1111) + 1111;
}

function cabecalho(h: CabecalhoBpa, linhas: number, folhas: number, ctrl: number): string {
  if (!/^\d{6}$/.test(h.competencia)) throw new Error("competencia deve ser AAAAMM");
  return (
    "01" + "#BPA#" + h.competencia + num(linhas, 6, "linhas") + num(folhas, 6, "folhas") + num(ctrl, 4, "controle") +
    alfa(h.orgaoResponsavel, 30, "orgaoResponsavel") + alfa(h.sigla, 6, "sigla") + num(h.cgcCpf, 14, "cgcCpf") +
    alfa(h.orgaoDestino, 40, "orgaoDestino") + h.destinoIndicador + alfa(h.versao, 10, "versao") + CRLF
  );
}

function validarComum(l: { cnes: string; competencia: string; cbo: string; procedimento: string; idade: number; quantidade: number }, i: number) {
  const p = `linha ${i + 1}`;
  if (!/^\d{7}$/.test(l.cnes)) throw new Error(`${p}: cnes deve ter 7 dígitos`);
  if (!/^\d{6}$/.test(l.competencia)) throw new Error(`${p}: competencia deve ser AAAAMM`);
  if (!/^\d{10}$/.test(l.procedimento)) throw new Error(`${p}: procedimento deve ter 10 dígitos`);
  if (!Number.isInteger(l.idade) || l.idade < 0 || l.idade > 130) throw new Error(`${p}: idade fora de 0–130`);
  if (!Number.isInteger(l.quantidade) || l.quantidade < 1 || l.quantidade > 999999) throw new Error(`${p}: quantidade inválida`);
}

export function gerarBpaConsolidado(h: CabecalhoBpa, linhas: LinhaBpaC[]): string {
  if (linhas.length === 0) throw new Error("BPA sem linhas");
  const corpo = linhas.map((l, i) => {
    validarComum(l, i);
    const folha = Math.floor(i / FOLHA_C) + 1, seq = (i % FOLHA_C) + 1;
    if (folha > 999) throw new Error("mais de 999 folhas");
    return "02" + num(l.cnes, 7, "cnes") + l.competencia + alfa(l.cbo, 6, "cbo") + num(folha, 3, "folha") + num(seq, 2, "seq") +
      num(l.procedimento, 10, "procedimento") + num(l.idade, 3, "idade") + num(l.quantidade, 6, "quantidade") + alfa(l.origem ?? "BPA", 3, "origem") + CRLF;
  });
  return cabecalho(h, linhas.length, Math.ceil(linhas.length / FOLHA_C), campoControle(linhas)) + corpo.join("");
}

export function gerarBpaIndividualizado(h: CabecalhoBpa, linhas: LinhaBpaI[]): string {
  if (linhas.length === 0) throw new Error("BPA sem linhas");
  const corpo = linhas.map((l, i) => {
    validarComum(l, i);
    const p = `linha ${i + 1}`;
    if (l.cnsPaciente && l.cpfPaciente) throw new Error(`${p}: informe CNS ou CPF do paciente, não ambos`);
    if (!/^\d{15}$/.test(l.cnsProfissional)) throw new Error(`${p}: CNS do profissional deve ter 15 dígitos`);
    if (!/^\d{8}$/.test(l.dataAtendimento) || !/^\d{8}$/.test(l.nascimento)) throw new Error(`${p}: datas devem ser AAAAMMDD`);
    const folha = Math.floor(i / FOLHA_I) + 1, seq = (i % FOLHA_I) + 1;
    if (folha > 999) throw new Error("mais de 999 folhas");
    return (
      "03" + num(l.cnes, 7, "cnes") + l.competencia + num(l.cnsProfissional, 15, "cnsProfissional") + alfa(l.cbo, 6, "cbo") + l.dataAtendimento +
      num(folha, 3, "folha") + num(seq, 2, "seq") + num(l.procedimento, 10, "procedimento") + numOuBranco(l.cnsPaciente, 15, "cnsPaciente") + l.sexo +
      numOuBranco(l.ibgeResidencia, 6, "ibge") + alfa(l.cid, 4, "cid") + num(l.idade, 3, "idade") + num(l.quantidade, 6, "quantidade") +
      numOuBranco(l.caraterAtendimento, 2, "caratenAtend") + numOuBranco(l.numeroAutorizacao, 13, "naut") + alfa(l.origem ?? "BPA", 3, "origem") +
      alfa(l.nomePaciente, 30, "nomePaciente") + l.nascimento + numOuBranco(l.raca, 2, "raca") + numOuBranco(l.etnia, 4, "etnia") +
      numOuBranco(l.nacionalidade, 3, "nacionalidade") + numOuBranco(l.servico, 3, "servico") + numOuBranco(l.classificacao, 3, "classificacao") +
      numOuBranco(l.equipeSeq, 8, "equipeSeq") + numOuBranco(l.equipeArea, 4, "equipeArea") + numOuBranco(l.cnpjOpm, 14, "cnpjOpm") +
      numOuBranco(l.cep, 8, "cep") + numOuBranco(l.logradouro, 3, "logradouro") + alfa(l.endereco, 30, "endereco") + alfa(l.complemento, 10, "complemento") +
      alfa(l.numero ?? "SN", 5, "numero") + alfa(l.bairro, 30, "bairro") + numOuBranco(l.telefone, 11, "telefone") + alfa(l.email, 40, "email") +
      numOuBranco(l.ine, 10, "ine") + numOuBranco(l.cpfPaciente, 11, "cpf") + (l.situacaoRua ?? " ") + (l.semCpf ?? " ") + CRLF
    );
  });
  return cabecalho(h, linhas.length, Math.ceil(linhas.length / FOLHA_I), campoControle(linhas)) + corpo.join("");
}
