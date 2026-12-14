import { and, desc, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { aih, aihFaixa, aihProcedimento, auditLog, cidadao, estabelecimento, internacao, prontuarioNumero } from "@/db/schema";
import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { formatarDataNoFuso } from "@/lib/domain/data-hora";
import { gerarArquivoAih, gerarRegistroAih } from "@/lib/integracoes/aih/sisaih01";
import type { Ator } from "./cidadao";
import { procedimento as buscarProcedimento } from "./sigtap";
import { exigir } from "./rbac";

const dig = (n: number, msg: string) => z.string().trim().length(n, msg).regex(/^[0-9]+$/, msg);
const doc = z
  .string()
  .trim()
  .regex(/^(\d{11}|\d{15})$/, "Documento deve ser CPF (11) ou CNS (15 dígitos)")
  .refine((v) => (v.length === 11 ? cpfValido(v) : cnsValido(v)), "CPF ou CNS com dígito verificador inválido");
const texto = (max: number) => z.string().trim().min(1).max(max);

export const dadosAihSchema = z.object({
  // Em branco: o sistema reserva o próximo número da faixa autorizada (ver proximoNumeroAih).
  numeroAih: dig(13, "Número da AIH deve ter 13 dígitos").refine(numeroAihValido, "Número da AIH inválido (dígito verificador módulo 11 ou 5º dígito igual a 0)").optional(),
  orgaoEmissor: texto(10),
  municipioHospital: dig(6, "Município (IBGE) deve ter 6 dígitos"),
  especialidade: dig(2, "Especialidade com 2 dígitos"),
  modalidade: z.enum(["02", "03", "04"]).default("02"),
  dataEmissao: z.iso.date(),
  procedimentoRealizado: dig(10, "Procedimento SIGTAP deve ter 10 dígitos"),
  motivoSaida: dig(2, "Motivo de saída com 2 dígitos (tabela do SISAIH01)").optional(), // em branco: usa o tipo de saída informado na alta
  docMedicoSolicitante: doc, docMedicoResponsavel: doc, docDiretorClinico: doc, docAutorizador: doc,
  racaCor: z.enum(["01", "02", "03", "04", "05"]),
  nacionalidade: dig(3, "Nacionalidade com 3 dígitos").default("010"),
  tipoLogradouro: dig(3, "Tipo de logradouro com 3 dígitos"),
  logradouro: texto(50), numeroEndereco: texto(7), complemento: z.string().trim().max(15).optional(),
  bairro: texto(30), municipioResidencia: dig(6, "Município (IBGE) deve ter 6 dígitos"),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF inválida"),
  cep: z.string().trim().regex(/^\d{8}$/, "CEP com 8 dígitos").optional(),
  prontuario: texto(15).optional(), // em branco: usa o número do prontuário do paciente nesta unidade (SIGSS pront_hospitalar)
  nomeResponsavel: texto(70),
  telefone: z.string().regex(/^[1-9][0-9]9[0-9]{8}$/, "Telefone com DDD e 9 dígitos (ex.: 62991234567)"),
  cboProfissional: dig(6, "CBO com 6 dígitos"),
}).refine((d) => new Set([d.docMedicoSolicitante, d.docMedicoResponsavel, d.docAutorizador]).size === 3, { message: "Solicitante, responsável e autorizador devem ser documentos diferentes (crítica do SISAIH01)", path: ["docAutorizador"] });

/** Regras confirmadas na consistência do SISAIH01 oficial: 5º dígito não pode ser 0 e o DV é o módulo 11 dos 12 primeiros dígitos (10 vira 0). */
export function numeroAihValido(n: string): boolean {
  if (!/^[0-9]{13}$/.test(n) || n[4] === "0") return false;
  const r = Number(n.slice(0, 12)) % 11;
  return Number(n[12]) === (r === 10 ? 0 : r);
}
const ident = (d: string) => (d.length === 11 ? "1" : "2");
const ymd = (d: string | Date) => (typeof d === "string" ? d : d.toISOString().slice(0, 10)).replaceAll("-", "");

export async function salvarDadosAih(db: Db, ator: Ator, internacaoId: string, entrada: z.input<typeof dadosAihSchema>) {
  exigir(ator.perfil, "faturamento:gerar");
  const parsed = dadosAihSchema.parse({ ...entrada, numeroAih: entrada.numeroAih || undefined });
  const [i] = await db.select().from(internacao).where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), isNull(internacao.excluidoEm)));
  if (!i) throw new Error("Internação não encontrada neste estabelecimento");
  if (parsed.dataEmissao < formatarDataNoFuso(i.admitidoEm)) {
    throw new Error("Data de emissão/autorização da AIH não pode ser anterior à data da internação");
  }
  const [pn] = parsed.prontuario ? [] : await db.select({ numero: prontuarioNumero.numero }).from(prontuarioNumero).where(and(eq(prontuarioNumero.cidadaoId, i.cidadaoId), eq(prontuarioNumero.estabelecimentoId, ator.estabelecimentoId), isNull(prontuarioNumero.excluidoEm)));
  const prontuario = parsed.prontuario ?? pn?.numero;
  if (!prontuario) throw new Error("Informe o prontuário (ou defina o número do prontuário do paciente nesta unidade)");
  const motivoSaida = parsed.motivoSaida ?? i.motivoSaidaSih;
  if (!motivoSaida) throw new Error("Informe o motivo de saída (ou registre a alta com o tipo de saída)");
  const [existente0] = await db.select({ n: aih.numeroAih }).from(aih).where(eq(aih.internacaoId, internacaoId));
  const d = { ...parsed, prontuario, motivoSaida, numeroAih: parsed.numeroAih ?? existente0?.n ?? (await proximoNumeroAih(db, ator)) }; // reedição mantém o número já reservado; só reserva depois de validar tudo
  const [existente] = await db.select().from(aih).where(eq(aih.internacaoId, internacaoId));
  return db.transaction(async (tx) => {
    if (existente) {
      const [r] = await tx.update(aih).set({ ...d, atualizadoEm: new Date() }).where(eq(aih.id, existente.id)).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "aih", entidadeId: r.id, acao: "ALTERACAO", depois: { numeroAih: d.numeroAih } });
      return r;
    }
    const [r] = await tx.insert(aih).values({ ...d, internacaoId }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "aih", entidadeId: r.id, acao: "INCLUSAO", depois: { numeroAih: d.numeroAih } });
    return r;
  });
}

export type ItemAih = { numeroAih: string; internacaoId: string; registro: string };
export type PendenciaAih = { internacaoId: string; motivo: string };

/** Lote SISAIH01 da competência de apresentação (AAAAMM): inclui as altas do mês anterior (a consistência oficial recusa data de saída igual ou posterior à apresentação). Quem não tem dados completos vira pendência, nunca é enviado pela metade. */
/** Máximo de AIH por lote: o contador do layout (QT_LOTE, SEQ_LOTE) tem 3 dígitos. */
export const MAX_AIH_LOTE = 999;

export async function gerarLoteAih(db: Db, ator: Ator, competencia: string, numeroLote: number) {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência no formato AAAAMM");
  const ano = Number(competencia.slice(0, 4)), mes = Number(competencia.slice(4));
  if (mes < 1 || mes > 12) throw new Error("Competência inválida");
  const ini = new Date(Date.UTC(ano, mes - 2, 1)), fim = new Date(Date.UTC(ano, mes - 1, 1));
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  // O layout do lote tem contador de 3 dígitos (QT_LOTE/SEQ_LOTE): cada lote leva até 999 AIH, em ordem de alta; o excedente sai com o lote seguinte (número do lote 2, 3...).
  const todos = await db.select({ i: internacao, c: cidadao, a: aih }).from(internacao)
    .innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
    .leftJoin(aih, eq(aih.internacaoId, internacao.id))
    .where(and(eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "ALTA"), isNull(internacao.excluidoEm), gte(internacao.altaEm, ini), lt(internacao.altaEm, fim)))
    .orderBy(internacao.altaEm, internacao.id);
  const rows = todos.slice((Math.max(1, numeroLote) - 1) * MAX_AIH_LOTE, Math.max(1, numeroLote) * MAX_AIH_LOTE);
  const aihIds = rows.flatMap((x) => (x.a ? [x.a.id] : []));
  const sec = new Map<string, { procedimento: string; quantidade: number }[]>();
  if (aihIds.length > 0) {
    for (const x of await db.select().from(aihProcedimento).where(inArray(aihProcedimento.aihId, aihIds)).orderBy(aihProcedimento.criadoEm)) {
      sec.set(x.aihId, [...(sec.get(x.aihId) ?? []), x]);
    }
  }
  const itens: ItemAih[] = []; const pendencias: PendenciaAih[] = [];
  const total = rows.length;
  rows.forEach(({ i, c, a }, idx) => {
    const pend = (motivo: string) => pendencias.push({ internacaoId: i.id, motivo });
    if (!a) return pend("Dados da AIH não preenchidos");
    if (!c.cns && !c.cpf) return pend("Paciente sem CNS nem CPF");
    if (!c.nomeMae) return pend("Paciente sem nome da mãe");
    if (a.racaCor === "05" && !c.etnia) return pend("Paciente indígena sem etnia cadastrada (obrigatória na AIH)");
    try {
      const registro = gerarRegistroAih({
        NU_LOTE: numeroLote, QT_LOTE: total, APRES_LOTE: competencia, SEQ_LOTE: idx + 1, ORG_EMIS_AIH: a.orgaoEmissor,
        CNES_HOSP: est.cnes, MUN_HOSP: a.municipioHospital, NU_AIH: a.numeroAih, IDENT_AIH: "01", ESPEC_AIH: a.especialidade,
        MOD_INTERN: a.modalidade, DT_EMISSAO: ymd(a.dataEmissao), DT_INTERN: ymd(i.admitidoEm), DT_SAIDA: ymd(i.altaEm!),
        PROC_SOLICITADO: i.procedimentoSolicitado ?? a.procedimentoRealizado, ST_MUDAPROC: (i.procedimentoSolicitado ?? a.procedimentoRealizado) === a.procedimentoRealizado ? "2" : "1",
        PROC_REALIZADO: a.procedimentoRealizado, CAR_INTERN: i.carater === "ELETIVO" ? "01" : "02", MOT_SAIDA: a.motivoSaida,
        IDENT_MED_SOL: ident(a.docMedicoSolicitante), DOC_MED_SOL: a.docMedicoSolicitante,
        IDENT_MED_RESP: ident(a.docMedicoResponsavel), DOC_MED_RESP: a.docMedicoResponsavel,
        IDENT_DIRCLINICO: ident(a.docDiretorClinico), DOC_DIRCLINICO: a.docDiretorClinico,
        IDENT_AUTORIZ: ident(a.docAutorizador), DOC_AUTORIZ: a.docAutorizador,
        DIAG_PRIN: (i.cidPrincipalAlta ?? i.cidPrincipal).replace(".", ""), NU_CPF_PAC: c.cpf ?? "", NM_PACIENTE: c.nome, DT_NASC_PAC: ymd(c.nascimento), SEXO_PAC: c.sexo,
        RACA_COR: a.racaCor, NM_MAE_PAC: c.nomeMae, NM_RESP_PAC: a.nomeResponsavel, TP_DOC_PAC: "5", ETNIA_INDIGENA: a.racaCor === "05" ? c.etnia ?? "0000" : "0000",
        NU_CNS: c.cns ?? "", NAC_PAC: a.nacionalidade, TP_LOGRADOURO: a.tipoLogradouro, LOGR_PAC: a.logradouro, NU_END_PAC: a.numeroEndereco,
        COMPL_END_PAC: a.complemento ?? "", BAIRRO_PAC: a.bairro, COD_MUN_END_PAC: a.municipioResidencia, UF_PAC: a.uf, CEP_PAC: a.cep ?? "", NU_PRONTUARIO: a.prontuario,
        PACIENTE_TEL_DDD: a.telefone.slice(0, 2), PACIENTE_TEL_NUM: a.telefone.slice(2),
        IN_PROF_1: ident(a.docMedicoResponsavel) , IDENT_PROF_1: a.docMedicoResponsavel, CBO_PROF_1: a.cboProfissional, IN_EQUIPE_1: "0", IN_SERVICO_1: "5", IDENT_SERVICO_1: est.cnes, IN_EXECUTOR_1: "5", IDENT_EXECUTOR_1: est.cnes,
        COD_PROCED_1: a.procedimentoRealizado, QTD_PROCED_1: 1,
        // Secundários: mesmo profissional responsável, serviço e executor do principal.
        ...Object.fromEntries((sec.get(a.id) ?? []).slice(0, 8).flatMap((x, k) => { const n = k + 2; return [
          [`IN_PROF_${n}`, ident(a.docMedicoResponsavel)], [`IDENT_PROF_${n}`, a.docMedicoResponsavel], [`CBO_PROF_${n}`, a.cboProfissional], [`IN_EQUIPE_${n}`, "0"],
          [`IN_SERVICO_${n}`, "5"], [`IDENT_SERVICO_${n}`, est.cnes], [`IN_EXECUTOR_${n}`, "5"], [`IDENT_EXECUTOR_${n}`, est.cnes],
          [`COD_PROCED_${n}`, x.procedimento], [`QTD_PROCED_${n}`, x.quantidade]]; })),
      } as never);
      itens.push({ numeroAih: a.numeroAih, internacaoId: i.id, registro });
    } catch (e) { pend((e as Error).message); }
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "aih", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { competencia, geradas: itens.length, pendencias: pendencias.length } });
  return { arquivo: gerarArquivoAih(itens.map((x) => x.registro)), itens, pendencias, totalNoPeriodo: todos.length, lotes: Math.max(1, Math.ceil(todos.length / MAX_AIH_LOTE)) };
}

/** Dígito verificador da AIH: módulo 11 dos 12 primeiros dígitos (10 vira 0). */
export function dvAih(doze: string): number { const r = Number(doze) % 11; return r === 10 ? 0 : r; }

export async function cadastrarFaixaAih(db: Db, ator: Ator, e: { prefixo: string; seqInicio: number; seqFim: number }) {
  exigir(ator.perfil, "usuario:gerir");
  const d = z.object({ prefixo: z.string().regex(/^\d{4}[1-9]$/, "Prefixo: 5 dígitos (UF, ano, tipo); o 5º não pode ser 0"), seqInicio: z.number().int().min(0), seqFim: z.number().int().max(9999999) })
    .refine((x) => x.seqFim >= x.seqInicio, "Fim da faixa menor que o início").parse(e);
  const [f] = await db.insert(aihFaixa).values({ ...d, estabelecimentoId: ator.estabelecimentoId, proximo: d.seqInicio }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "aih_faixa", entidadeId: f.id, acao: "INCLUSAO", depois: d });
  return f;
}

export async function listarFaixasAih(db: Db, ator: Ator) {
  exigir(ator.perfil, "faturamento:gerar");
  const rows = await db
    .select()
    .from(aihFaixa)
    .where(eq(aihFaixa.estabelecimentoId, ator.estabelecimentoId))
    .orderBy(desc(aihFaixa.ativa), desc(aihFaixa.criadoEm));
  return rows.map((f) => ({
    id: f.id,
    prefixo: f.prefixo,
    seqInicio: f.seqInicio,
    seqFim: f.seqFim,
    proximo: f.proximo,
    ativa: f.ativa && f.proximo <= f.seqFim,
    disponiveis: Math.max(0, f.seqFim - f.proximo + 1),
  }));
}

/** Próximo número de AIH da faixa ativa, sem repetir sob concorrência (UPDATE atômico). Sem faixa cadastrada ou esgotada: erro explícito. */
export async function proximoNumeroAih(db: Db, ator: Ator): Promise<string> {
  exigir(ator.perfil, "faturamento:gerar");
  const [f] = await db.update(aihFaixa).set({ proximo: sql`${aihFaixa.proximo} + 1`, atualizadoEm: new Date() })
    .where(and(eq(aihFaixa.estabelecimentoId, ator.estabelecimentoId), eq(aihFaixa.ativa, true), sql`${aihFaixa.proximo} <= ${aihFaixa.seqFim}`,
      sql`${aihFaixa.id} = (select id from aih_faixa where estabelecimento_id = ${ator.estabelecimentoId} and ativa and proximo <= seq_fim order by criado_em limit 1)`)).returning();
  if (!f) throw new Error("Nenhuma faixa de numeração de AIH disponível: cadastre ou amplie a faixa autorizada pela SES");
  const doze = f.prefixo + String(f.proximo - 1).padStart(7, "0");
  return doze + dvAih(doze);
}

const secundariosSchema = z.array(z.object({ procedimento: dig(10, "Procedimento SIGTAP com 10 dígitos"), quantidade: z.number().int().min(1).max(999) })).max(8, "No máximo 8 procedimentos secundários (SISAIH01)");

/** Substitui os procedimentos secundários da AIH da internação (o principal é `procedimentoRealizado`). */
export async function definirProcedimentosSecundarios(db: Db, ator: Ator, internacaoId: string, lista: z.input<typeof secundariosSchema>) {
  exigir(ator.perfil, "faturamento:gerar");
  const itens = secundariosSchema.parse(lista);
  const [a] = await db.select({ a: aih }).from(aih).innerJoin(internacao, eq(internacao.id, aih.internacaoId))
    .where(and(eq(aih.internacaoId, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId)));
  if (!a) throw new Error("Salve primeiro os dados da AIH desta internação");
  const vistos = new Set<string>([a.a.procedimentoRealizado]);
  for (const i of itens) {
    if (vistos.has(i.procedimento)) throw new Error(`Procedimento ${i.procedimento} repetido (ou igual ao principal)`);
    vistos.add(i.procedimento);
    if (!(await buscarProcedimento(db, i.procedimento))) throw new Error(`Procedimento ${i.procedimento} não existe na SIGTAP carregada`);
  }
  await db.transaction(async (tx) => {
    await tx.delete(aihProcedimento).where(eq(aihProcedimento.aihId, a.a.id));
    if (itens.length) await tx.insert(aihProcedimento).values(itens.map((i) => ({ ...i, aihId: a.a.id })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "aih", entidadeId: a.a.id, acao: "ALTERACAO", depois: { secundarios: itens.length } });
  });
  return itens.length;
}
