import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { aih, auditLog, cidadao, estabelecimento, internacao } from "@/db/schema";
import { gerarArquivoAih, gerarRegistroAih } from "@/lib/integracoes/aih/sisaih01";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const dig = (n: number, msg: string) => z.string().trim().length(n, msg).regex(/^[0-9]+$/, msg);
const doc = z.string().trim().regex(/^(\d{11}|\d{15})$/, "Documento deve ser CPF (11) ou CNS (15 dígitos)");
const texto = (max: number) => z.string().trim().min(1).max(max);

export const dadosAihSchema = z.object({
  numeroAih: dig(13, "Número da AIH deve ter 13 dígitos").refine(numeroAihValido, "Número da AIH inválido (dígito verificador módulo 11 ou 5º dígito igual a 0)"),
  orgaoEmissor: texto(10),
  municipioHospital: dig(6, "Município (IBGE) deve ter 6 dígitos"),
  especialidade: dig(2, "Especialidade com 2 dígitos"),
  modalidade: z.enum(["02", "03", "04"]).default("02"),
  dataEmissao: z.iso.date(),
  procedimentoRealizado: dig(10, "Procedimento SIGTAP deve ter 10 dígitos"),
  motivoSaida: dig(2, "Motivo de saída com 2 dígitos (tabela do SISAIH01)"),
  docMedicoSolicitante: doc, docMedicoResponsavel: doc, docDiretorClinico: doc, docAutorizador: doc,
  racaCor: z.enum(["01", "02", "03", "04", "05"]),
  nacionalidade: dig(3, "Nacionalidade com 3 dígitos").default("010"),
  tipoLogradouro: dig(3, "Tipo de logradouro com 3 dígitos"),
  logradouro: texto(50), numeroEndereco: texto(7), complemento: z.string().trim().max(15).optional(),
  bairro: texto(30), municipioResidencia: dig(6, "Município (IBGE) deve ter 6 dígitos"),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF inválida"),
  cep: z.string().trim().regex(/^\d{8}$/, "CEP com 8 dígitos").optional(),
  prontuario: texto(15), nomeResponsavel: texto(70),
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
  const d = dadosAihSchema.parse(entrada);
  const [i] = await db.select().from(internacao).where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), isNull(internacao.excluidoEm)));
  if (!i) throw new Error("Internação não encontrada neste estabelecimento");
  const [existente] = await db.select().from(aih).where(eq(aih.internacaoId, internacaoId));
  if (existente) {
    const [r] = await db.update(aih).set({ ...d, atualizadoEm: new Date() }).where(eq(aih.id, existente.id)).returning();
    await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "aih", entidadeId: r.id, acao: "ALTERACAO", depois: { numeroAih: d.numeroAih } });
    return r;
  }
  const [r] = await db.insert(aih).values({ ...d, internacaoId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "aih", entidadeId: r.id, acao: "INCLUSAO", depois: { numeroAih: d.numeroAih } });
  return r;
}

export type ItemAih = { numeroAih: string; internacaoId: string; registro: string };
export type PendenciaAih = { internacaoId: string; motivo: string };

/** Lote SISAIH01 da competência de apresentação (AAAAMM): inclui as altas do mês anterior (a consistência oficial recusa data de saída igual ou posterior à apresentação). Quem não tem dados completos vira pendência, nunca é enviado pela metade. */
export async function gerarLoteAih(db: Db, ator: Ator, competencia: string, numeroLote: number) {
  exigir(ator.perfil, "faturamento:gerar");
  if (!/^\d{6}$/.test(competencia)) throw new Error("Competência no formato AAAAMM");
  const ano = Number(competencia.slice(0, 4)), mes = Number(competencia.slice(4));
  if (mes < 1 || mes > 12) throw new Error("Competência inválida");
  const ini = new Date(Date.UTC(ano, mes - 2, 1)), fim = new Date(Date.UTC(ano, mes - 1, 1));
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const rows = await db.select({ i: internacao, c: cidadao, a: aih }).from(internacao)
    .innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
    .leftJoin(aih, eq(aih.internacaoId, internacao.id))
    .where(and(eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "ALTA"), isNull(internacao.excluidoEm), gte(internacao.altaEm, ini), lt(internacao.altaEm, fim)));
  const itens: ItemAih[] = []; const pendencias: PendenciaAih[] = [];
  const total = rows.length;
  rows.forEach(({ i, c, a }, idx) => {
    const pend = (motivo: string) => pendencias.push({ internacaoId: i.id, motivo });
    if (!a) return pend("Dados da AIH não preenchidos");
    if (!c.cns && !c.cpf) return pend("Paciente sem CNS nem CPF");
    if (!c.nomeMae) return pend("Paciente sem nome da mãe");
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
        DIAG_PRIN: i.cidPrincipal.replace(".", ""), NU_CPF_PAC: c.cpf ?? "", NM_PACIENTE: c.nome, DT_NASC_PAC: ymd(c.nascimento), SEXO_PAC: c.sexo,
        RACA_COR: a.racaCor, NM_MAE_PAC: c.nomeMae, NM_RESP_PAC: a.nomeResponsavel, TP_DOC_PAC: "5", ETNIA_INDIGENA: "0000",
        NU_CNS: c.cns ?? "", NAC_PAC: a.nacionalidade, TP_LOGRADOURO: a.tipoLogradouro, LOGR_PAC: a.logradouro, NU_END_PAC: a.numeroEndereco,
        COMPL_END_PAC: a.complemento ?? "", BAIRRO_PAC: a.bairro, COD_MUN_END_PAC: a.municipioResidencia, UF_PAC: a.uf, CEP_PAC: a.cep ?? "", NU_PRONTUARIO: a.prontuario,
        PACIENTE_TEL_DDD: a.telefone.slice(0, 2), PACIENTE_TEL_NUM: a.telefone.slice(2),
        IN_PROF_1: ident(a.docMedicoResponsavel) , IDENT_PROF_1: a.docMedicoResponsavel, CBO_PROF_1: a.cboProfissional, IN_EQUIPE_1: "0", IN_SERVICO_1: "5", IDENT_SERVICO_1: est.cnes, IN_EXECUTOR_1: "5", IDENT_EXECUTOR_1: est.cnes,
        COD_PROCED_1: a.procedimentoRealizado, QTD_PROCED_1: 1,
      });
      itens.push({ numeroAih: a.numeroAih, internacaoId: i.id, registro });
    } catch (e) { pend((e as Error).message); }
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "aih", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { competencia, geradas: itens.length, pendencias: pendencias.length } });
  return { arquivo: gerarArquivoAih(itens.map((x) => x.registro)), itens, pendencias };
}
