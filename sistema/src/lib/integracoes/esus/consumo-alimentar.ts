import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteComTipo, ESQ_LOTACAO, TIPO_DADO_SERIALIZADO, type InstalacaoLedi, type UnicaLotacaoHeader } from "./ledi";
import { CBO_CONSUMO_ALIMENTAR } from "./cbo-consumo-alimentar";
import { serializar, type Esquema } from "./thrift";

// Ficha de Marcadores de Consumo Alimentar (LEDI APS): campos, perguntas e códigos de resposta lidos das classes Thrift do PEC 5.6.8
// (FichaConsumoAlimentarThrift, Pergunta*EnumThrift, Resposta*EnumThrift). Tipo de dado serializado 12.
export const ESQ_PERGUNTA_SIMPLES: Esquema = { pergunta: { id: 1, t: "i32" }, respostaUnicaEscolha: { id: 2, t: "i32" } };
export const ESQ_PERGUNTA_MAIS_DOIS_ANOS: Esquema = { pergunta: { id: 1, t: "i32" }, respostaUnicaEscolha: { id: 2, t: "i32" }, respostaMultiplaEscolha: { id: 3, t: "list", e: "i32" } };
export const ESQ_CONSUMO_ALIMENTAR: Esquema = {
  headerTransport: { id: 1, t: "struct", s: ESQ_LOTACAO }, cnsCidadao: { id: 2, t: "string" }, identificacaoUsuarioV434: { id: 3, t: "string" }, dataNascimento: { id: 4, t: "i64" }, sexo: { id: 5, t: "i64" },
  localAtendimento: { id: 6, t: "i64" },
  perguntasQuestionarioCriancasMenoresSeisMeses: { id: 7, t: "list", e: { s: ESQ_PERGUNTA_SIMPLES } },
  perguntasQuestionarioCriancasDeSeisVinteTresMeses: { id: 8, t: "list", e: { s: ESQ_PERGUNTA_SIMPLES } },
  perguntasQuestionarioCriancasComMaisDoisAnos: { id: 9, t: "list", e: { s: ESQ_PERGUNTA_MAIS_DOIS_ANOS } },
  uuidFicha: { id: 10, t: "string" }, tpCdsOrigem: { id: 11, t: "i32" }, cpfCidadao: { id: 12, t: "string" }, stCidadaoNaoPossuiCpf: { id: 13, t: "bool" }, justificativaCidadaoNaoPossuiCpf: { id: 14, t: "i64" },
};

export type Faixa = "MENOR_6M" | "DE_6_A_23M" | "MAIOR_2A";
export const FAIXAS: Record<Faixa, string> = { MENOR_6M: "Menor de 6 meses", DE_6_A_23M: "6 a 23 meses", MAIOR_2A: "2 anos ou mais" };
/** Respostas de escolha única (RespostaUnicaEscolhaEnumThrift). */
export const SIM = 0, NAO = 1, NAO_SABE = 2;
export const RESPOSTA: Record<number, string> = { 0: "Sim", 1: "Não", 2: "Não sabe", 3: "Uma vez", 4: "Duas vezes", 5: "Três vezes ou mais", 6: "Em pedaços", 7: "Amassada", 8: "Passada na peneira", 9: "Liquidificada", 10: "Só o caldo" };
export const REFEICOES: Record<number, string> = { 0: "Café da manhã", 1: "Lanche da manhã", 2: "Almoço", 3: "Lanche da tarde", 4: "Jantar", 5: "Ceia" };

const SNS = [SIM, NAO, NAO_SABE], VEZES = [3, 4, 5, NAO_SABE], FORMAS = [6, 7, 8, 9, 10, NAO_SABE]; // nas subperguntas o PEC aceita também "Não sabe"
export type Pergunta = { codigo: number; texto: string; respostas: number[]; multipla?: boolean; seSim?: number };
/** Perguntas de cada faixa, com os códigos do PEC. `seSim`: só se responde quando a pergunta indicada foi respondida "Sim". */
export const PERGUNTAS: Record<Faixa, Pergunta[]> = {
  MENOR_6M: [
    [0, "A criança ontem tomou leite do peito?"], [1, "Mingau"], [2, "Água/chá"], [3, "Leite de vaca"], [4, "Fórmula infantil"], [5, "Suco de fruta"], [6, "Fruta"], [7, "Comida de sal (de panela, papa ou sopa)"], [8, "Outros alimentos/bebidas"],
  ].map(([codigo, texto]) => ({ codigo: codigo as number, texto: texto as string, respostas: SNS })),
  DE_6_A_23M: [
    { codigo: 0, texto: "A criança ontem tomou leite do peito?", respostas: SNS },
    { codigo: 1, texto: "Ontem a criança comeu fruta inteira, em pedaço ou amassada?", respostas: SNS },
    { codigo: 2, texto: "Se sim, quantas vezes?", respostas: VEZES, seSim: 1 },
    { codigo: 3, texto: "Ontem a criança comeu comida de sal (de panela, papa ou sopa)?", respostas: SNS },
    { codigo: 4, texto: "Se comeu comida de sal, quantas vezes?", respostas: VEZES, seSim: 3 },
    { codigo: 5, texto: "Se sim, essa comida foi oferecida:", respostas: FORMAS, seSim: 3 },
    ...[[6, "Outro leite que não o leite do peito"], [7, "Mingau com leite"], [8, "Iogurte"], [9, "Legumes"], [10, "Vegetal ou fruta de cor alaranjada ou folhas escuras"], [11, "Verdura de folha"], [12, "Carne"], [13, "Fígado"],
      [14, "Feijão"], [15, "Arroz, batata, inhame, mandioca, farinha ou macarrão"], [16, "Hambúrguer e/ou embutidos"], [17, "Bebidas adoçadas"], [18, "Macarrão instantâneo, salgadinhos ou biscoitos salgados"], [19, "Biscoito recheado, doces ou guloseimas"],
    ].map(([codigo, texto]) => ({ codigo: codigo as number, texto: texto as string, respostas: SNS })),
  ],
  MAIOR_2A: [
    { codigo: 0, texto: "Você tem costume de realizar as refeições assistindo TV, mexendo no computador e/ou celular?", respostas: SNS },
    { codigo: 1, texto: "Quais refeições você faz ao longo do dia?", respostas: [0, 1, 2, 3, 4, 5], multipla: true },
    ...[[2, "Feijão"], [3, "Frutas frescas"], [4, "Verduras e/ou legumes"], [5, "Hambúrguer e/ou embutidos"], [6, "Bebidas adoçadas"], [7, "Macarrão instantâneo, salgadinhos ou biscoitos salgados"], [8, "Biscoito recheado, doces ou guloseimas"],
    ].map(([codigo, texto]) => ({ codigo: codigo as number, texto: texto as string, respostas: SNS })),
  ],
};
/**
 * Valores enviados no Thrift (o segundo argumento de cada constante dos enums do PEC): diferem da posição do enum e têm saltos. Internamente usamos a posição (0, 1, 2...),
 * que é a que o SIGSS também guarda; a tradução acontece só na serialização.
 */
export const PERGUNTA_ENVIADA: Record<Faixa, number[]> = {
  MENOR_6M: [1, 3, 4, 5, 6, 7, 8, 9, 10],
  DE_6_A_23M: [21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41],
  MAIOR_2A: [11, 12, 14, 15, 16, 17, 18, 19, 20],
};
export const respostaEnviada = (r: number) => r + 1; // SIM 1, NAO 2, NAO_SABE 3, UMA_VEZ 4 ... SO_O_CALDO 11
export const refeicaoEnviada = (r: number) => r + 12; // CAFE_DA_MANHA 12 ... CEIA 17
export type RespostaFicha = { pergunta: number; resposta?: number; multipla?: number[] };

/** Faixa etária pela idade em meses completos na data da ficha: <6 meses, 6 a 23 meses, 24 meses ou mais. */
export function faixaPorIdade(nascimento: string, data: string): Faixa {
  const n = new Date(`${nascimento}T12:00:00Z`), d = new Date(`${data}T12:00:00Z`);
  let meses = (d.getUTCFullYear() - n.getUTCFullYear()) * 12 + d.getUTCMonth() - n.getUTCMonth();
  if (d.getUTCDate() < n.getUTCDate()) meses--;
  if (meses < 0) throw new Error("Data da ficha anterior ao nascimento");
  return meses < 6 ? "MENOR_6M" : meses < 24 ? "DE_6_A_23M" : "MAIOR_2A";
}

/**
 * Confere as respostas com as perguntas da faixa, como o PEC: **todas** as perguntas respondidas; resposta do domínio da pergunta; subperguntas respondidas quando a pergunta de origem
 * for "Sim" e não respondidas nos demais casos.
 */
export function validarRespostas(faixa: Faixa, respostas: RespostaFicha[]): string[] {
  const e: string[] = [], cat = new Map(PERGUNTAS[faixa].map((p) => [p.codigo, p])), vistas = new Set<number>();
  for (const r of respostas) {
    const p = cat.get(r.pergunta);
    if (!p) { e.push(`pergunta ${r.pergunta} não existe na faixa ${FAIXAS[faixa]}`); continue; }
    if (vistas.has(r.pergunta)) { e.push(`pergunta ${r.pergunta} respondida mais de uma vez`); continue; }
    vistas.add(r.pergunta);
    if (p.multipla) {
      if (!r.multipla || r.multipla.length < 1 || r.multipla.some((x) => !p.respostas.includes(x)) || new Set(r.multipla).size !== r.multipla.length || r.resposta !== undefined) e.push(`pergunta ${r.pergunta}: marque ao menos uma opção válida, sem repetir`);
    } else if (r.resposta === undefined || !p.respostas.includes(r.resposta) || r.multipla) e.push(`pergunta ${r.pergunta}: resposta fora do domínio`);
  }
  for (const r of respostas) {
    const p = cat.get(r.pergunta);
    if (p?.seSim !== undefined) { const base = respostas.find((x) => x.pergunta === p.seSim); if (!base || base.resposta !== SIM) e.push(`pergunta ${r.pergunta}: só se responde quando a pergunta ${p.seSim} for "Sim"`); }
  }
  if (respostas.length < 1) e.push("nenhuma pergunta respondida");
  for (const p of PERGUNTAS[faixa]) {
    const base = p.seSim === undefined ? null : respostas.find((x) => x.pergunta === p.seSim);
    const exigida = p.seSim === undefined || base?.resposta === SIM;
    if (exigida && !vistas.has(p.codigo) && respostas.length) e.push(`pergunta ${p.codigo} sem resposta (o PEC exige todas as perguntas do questionário)`);
  }
  return e;
}

export interface FichaConsumoAlimentar {
  uuidFicha: string; tpCdsOrigem: number; headerTransport: UnicaLotacaoHeader; cnsCidadao?: string; cpfCidadao?: string; stCidadaoNaoPossuiCpf?: boolean; justificativaCidadaoNaoPossuiCpf?: number;
  dataNascimento: number; sexo: number; localAtendimento: number; faixa: Faixa; respostas: RespostaFicha[];
}

export function validarFichaConsumoAlimentar(f: FichaConsumoAlimentar, agora = Date.now()): string[] {
  const e: string[] = [], h = f.headerTransport;
  if (f.uuidFicha.length < 36 || f.uuidFicha.length > 44) e.push("uuidFicha deve ter 36–44 caracteres");
  if (f.tpCdsOrigem !== 3) e.push("tpCdsOrigem deve ser 3");
  if (!cnsValido(h.profissionalCNS)) e.push("profissionalCNS inválido");
  if (!/^\d{6}$/.test(h.cboCodigo_2002)) e.push("cboCodigo_2002 deve ter 6 dígitos");
  if (!/^\d{7}$/.test(h.cnes)) e.push("cnes deve ter 7 dígitos");
  if (!/^\d{7}$/.test(h.codigoIbgeMunicipio)) e.push("codigoIbgeMunicipio deve ter 7 dígitos");
  if (h.dataAtendimento > agora) e.push("dataAtendimento no futuro");
  if (f.cnsCidadao && !cnsValido(f.cnsCidadao)) e.push("cnsCidadao inválido");
  if (f.cpfCidadao && !cpfValido(f.cpfCidadao)) e.push("cpfCidadao inválido");
  if (!f.cnsCidadao && !f.cpfCidadao) e.push("informe CNS ou CPF do cidadão");
  if (f.cnsCidadao && f.cpfCidadao) e.push("informe CNS ou CPF do cidadão, não ambos");
  if (![0, 1, 4].includes(f.sexo)) e.push("sexo fora do domínio");
  if (f.dataNascimento > agora) e.push("dataNascimento no futuro");
  if (f.localAtendimento < 1 || f.localAtendimento > 10) e.push("localAtendimento deve ser 1–10");
  if (/^\d{6}$/.test(h.cboCodigo_2002) && !CBO_CONSUMO_ALIMENTAR.has(h.cboCodigo_2002)) e.push(`CBO ${h.cboCodigo_2002} não é aceito pelo PEC nesta ficha`);
  e.push(...validarRespostas(f.faixa, f.respostas));
  return e;
}

export function serializarFichaConsumoAlimentar(f: FichaConsumoAlimentar, agora = Date.now()): Uint8Array {
  const erros = validarFichaConsumoAlimentar(f, agora);
  if (erros.length) throw new Error(`Ficha inválida: ${erros.join("; ")}`);
  const campo = { MENOR_6M: "perguntasQuestionarioCriancasMenoresSeisMeses", DE_6_A_23M: "perguntasQuestionarioCriancasDeSeisVinteTresMeses", MAIOR_2A: "perguntasQuestionarioCriancasComMaisDoisAnos" }[f.faixa];
  const { faixa: _f, respostas, ...resto } = f;
  void _f;
  return serializar(ESQ_CONSUMO_ALIMENTAR, { ...resto, [campo]: respostas.map((r) => ({ pergunta: PERGUNTA_ENVIADA[f.faixa][r.pergunta], ...(r.multipla ? { respostaMultiplaEscolha: r.multipla.map(refeicaoEnviada) } : { respostaUnicaEscolha: respostaEnviada(r.resposta!) }) })) });
}

export function dadoTransporteConsumoAlimentar(f: FichaConsumoAlimentar, inst: InstalacaoLedi, numLote = 0, agora = Date.now()): Uint8Array {
  const h = f.headerTransport;
  return dadoTransporteComTipo({ uuid: f.uuidFicha, tipo: TIPO_DADO_SERIALIZADO.marcadoresConsumoAlimentar, cnes: h.cnes, ibge: h.codigoIbgeMunicipio, ine: h.ine, dado: serializarFichaConsumoAlimentar(f, agora) }, inst, numLote);
}
