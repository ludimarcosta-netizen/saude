import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acesso, auditLog, cidadao, estabelecimento, internacao, leito, prontuarioNumero, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { descricoesCid } from "./catalogo-diagnostico";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

const opcional = <T extends z.ZodType>(s: T) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), s.optional());

export const leitoSchema = z.object({ codigo: z.string().trim().min(1).max(20).toUpperCase(), setor: z.string().trim().min(2).max(60), tipo: z.enum(["ENFERMARIA", "UTI"]).default("ENFERMARIA") });
export const admissaoSchema = z.object({
  cidadaoId: z.uuid(),
  leitoId: z.uuid(),
  carater: z.enum(["ELETIVO", "URGENCIA"]),
  cidPrincipal: z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido"),
  procedimentoSolicitado: opcional(z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos")),
  cidSecundario: opcional(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID secundário inválido")),
  cidCausasAssociadas: opcional(z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID de causas associadas inválido")),
  tipoAcidente: opcional(z.enum(["TRANSITO", "TRABALHO_TIPICO", "TRABALHO_TRAJETO"])),
  clinica: opcional(z.string().trim().regex(/^\d{2}$/, "Clínica com 2 dígitos")),
  observacao: opcional(z.string().trim().max(1000)),
  sintomas: opcional(z.string().trim().max(1000)),
  justificativaInternacao: opcional(z.string().trim().max(1000)),
  resultadosProvas: opcional(z.string().trim().max(1000)),
  diagnosticoInicial: opcional(z.string().trim().max(200)),
  responsavelId: opcional(z.uuid("Responsável inválido")),
});
export const MOTIVOS_ALTA = ["MELHORADO", "CURADO", "TRANSFERENCIA", "EVASAO", "OBITO", "OUTROS"] as const;

export async function criarLeito(db: Db, ator: Ator, entrada: z.input<typeof leitoSchema>) {
  exigir(ator.perfil, "internacao:gerir");
  const d = leitoSchema.parse(entrada);
  const [l] = await db.insert(leito).values({ ...d, estabelecimentoId: ator.estabelecimentoId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "leito", entidadeId: l.id, acao: "INCLUSAO", depois: d });
  return l;
}

/** Mapa de leitos do estabelecimento do ator, com a internação ativa (se houver). */
export async function mapaDeLeitos(db: Db, ator: Ator) {
  exigir(ator.perfil, "internacao:ler");
  const rows = await db.select({ l: leito, i: internacao, paciente: cidadao.nome }).from(leito)
    .leftJoin(internacao, and(eq(internacao.leitoId, leito.id), eq(internacao.status, "INTERNADO")))
    .leftJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
    .where(and(eq(leito.estabelecimentoId, ator.estabelecimentoId), eq(leito.ativo, true), isNull(leito.excluidoEm)))
    .orderBy(asc(leito.setor), asc(leito.codigo));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return rows.map((r) => ({ leitoId: r.l.id, codigo: r.l.codigo, setor: r.l.setor, ocupado: !!r.i, paciente: r.paciente ?? null, internacaoId: r.i?.id ?? null }));
}

export async function internar(db: Db, ator: Ator, entrada: z.input<typeof admissaoSchema>) {
  exigir(ator.perfil, "internacao:gerir");
  const d = admissaoSchema.parse(entrada);
  if (d.procedimentoSolicitado && !(await buscarProcedimento(db, d.procedimentoSolicitado))) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [l] = await tx.select().from(leito).where(and(eq(leito.id, d.leitoId), eq(leito.estabelecimentoId, ator.estabelecimentoId), eq(leito.ativo, true), isNull(leito.excluidoEm)));
    if (!l) throw new Error("Leito inexistente ou inativo neste estabelecimento");
    if (d.responsavelId) {
      const [r] = await tx.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.responsavelId), isNull(cidadao.excluidoEm)));
      if (!r || !r.ativo) throw new Error("Responsável inativo ou inexistente");
    }
    try {
      const [i] = await tx.insert(internacao).values({ ...d, estabelecimentoId: ator.estabelecimentoId, medicoId: ator.usuarioId }).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: i.id, acao: "INCLUSAO", depois: { id: i.id, cidadaoId: d.cidadaoId, leitoId: d.leitoId } });
      return i;
    } catch (e) {
      if ((e as { code?: string; cause?: { code?: string } }).code === "23505" || (e as { cause?: { code?: string } }).cause?.code === "23505") throw new Error("Leito ocupado ou paciente já internado");
      throw e;
    }
  });
}

export async function transferir(db: Db, ator: Ator, internacaoId: string, leitoDestinoId: string) {
  exigir(ator.perfil, "internacao:gerir");
  z.uuid().parse(leitoDestinoId);
  return db.transaction(async (tx) => {
    const [i] = await tx.select().from(internacao).where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"), isNull(internacao.excluidoEm)));
    if (!i) throw new Error("Internação ativa não encontrada");
    const [l] = await tx.select().from(leito).where(and(eq(leito.id, leitoDestinoId), eq(leito.estabelecimentoId, ator.estabelecimentoId), eq(leito.ativo, true), isNull(leito.excluidoEm)));
    if (!l) throw new Error("Leito de destino inexistente ou inativo");
    const [ocupado] = await tx.select({ id: internacao.id }).from(internacao).where(and(eq(internacao.leitoId, leitoDestinoId), eq(internacao.status, "INTERNADO")));
    if (ocupado) throw new Error("Leito de destino ocupado");
    const [u] = await tx.update(internacao).set({ leitoId: leitoDestinoId, atualizadoEm: new Date() }).where(eq(internacao.id, internacaoId)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "ALTERACAO", antes: { leitoId: i.leitoId }, depois: { leitoId: leitoDestinoId } });
    return u;
  });
}

/** Tipos de saída do SIH/SIGSS que encerram a internação (os de "permanência" 2x não dão alta). Valor = motivo resumido. */
export const SAIDAS_SIH: Record<string, (typeof MOTIVOS_ALTA)[number]> = {
  "11": "CURADO", "12": "MELHORADO", "14": "OUTROS", "15": "MELHORADO", "16": "EVASAO", "18": "OUTROS", "19": "MELHORADO", "31": "TRANSFERENCIA", "32": "TRANSFERENCIA",
  "41": "OBITO", "42": "OBITO", "43": "OBITO", "51": "OUTROS", "61": "MELHORADO", "62": "MELHORADO", "63": "MELHORADO", "64": "MELHORADO", "65": "OBITO", "66": "OBITO", "67": "OBITO",
};
const cid = z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido");
export const altaSchema = z.object({
  tipoObito: opcional(z.coerce.number().int().min(1).max(2)),
  cidCausaMorte: opcional(cid),
  cidPrincipal: opcional(cid),
  cidSecundario: opcional(cid),
  cidCausasAssociadas: opcional(cid),
  observacao: opcional(z.string().trim().max(1000)),
});

/** `motivo`: motivo resumido (MELHORADO...) ou o tipo de saída do SIH com 2 dígitos (11, 12, 31, 41...). */
export async function darAlta(db: Db, ator: Ator, internacaoId: string, motivo: string, complemento: z.input<typeof altaSchema> = {}) {
  exigir(ator.perfil, "internacao:gerir");
  const sih = /^\d{2}$/.test(motivo) ? motivo : null;
  if (sih && !SAIDAS_SIH[sih]) throw new Error("Tipo de saída inválido para alta (códigos de permanência não encerram a internação)");
  const m = sih ? SAIDAS_SIH[sih] : z.enum(MOTIVOS_ALTA).parse(motivo);
  const c = altaSchema.parse(complemento);
  const obito = m === "OBITO";
  if (obito && !c.cidCausaMorte) throw new Error("Óbito: informe o CID da causa da morte");
  return db.transaction(async (tx) => {
    const [u] = await tx.update(internacao).set({
      status: "ALTA", altaEm: new Date(), motivoAlta: m, motivoSaidaSih: sih, atualizadoEm: new Date(),
      tipoObito: obito ? c.tipoObito ?? null : null, cidCausaMorte: obito ? c.cidCausaMorte ?? null : null, cidPrincipalAlta: c.cidPrincipal ?? null,
      ...(c.cidSecundario ? { cidSecundario: c.cidSecundario } : {}), ...(c.cidCausasAssociadas ? { cidCausasAssociadas: c.cidCausasAssociadas } : {}), observacaoAlta: c.observacao ?? null,
    }).where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"))).returning();
    if (!u) throw new Error("Internação ativa não encontrada");
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "ALTERACAO", antes: { status: "INTERNADO" }, depois: { status: "ALTA", motivo: m, saidaSih: sih } });
    return u;
  });
}

export async function historicoInternacoes(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "internacao:ler");
  z.uuid().parse(cidadaoId);
  const itens = await db.select().from(internacao).where(and(eq(internacao.cidadaoId, cidadaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), isNull(internacao.excluidoEm))).orderBy(desc(internacao.admitidoEm)).limit(50);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "internacao", entidadeId: cidadaoId, acao: "LEITURA" });
  return itens;
}

export async function internacoesPaginadas(db: Db, ator: Ator, pag: { status?: "INTERNADO" | "ALTA"; pagina?: number; porPagina?: number } = {}) {
  exigir(ator.perfil, "internacao:ler");
  const pagina = Math.max(1, Math.trunc(pag.pagina ?? 1));
  const porPagina = Math.min(200, Math.max(1, Math.trunc(pag.porPagina ?? 50)));
  const where = and(eq(internacao.estabelecimentoId, ator.estabelecimentoId), isNull(internacao.excluidoEm), pag.status ? eq(internacao.status, pag.status) : undefined);
  const [itens, [{ total }]] = await Promise.all([
    db.select({ i: internacao, paciente: cidadao.nome, medico: usuario.nome, setor: leito.setor, codigo: leito.codigo })
      .from(internacao)
      .innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
      .innerJoin(usuario, eq(usuario.id, internacao.medicoId))
      .innerJoin(leito, eq(leito.id, internacao.leitoId))
      .where(where)
      .orderBy(desc(internacao.admitidoEm))
      .limit(porPagina)
      .offset((pagina - 1) * porPagina),
    db.select({ total: sql<number>`count(*)::int` }).from(internacao).where(where),
  ]);
  return { itens, total, pagina, porPagina };
}

/** Internados do estabelecimento, como na agenda hospitalar do SIGSS: idade, dias, leito e médico responsável. */
export async function internadosDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "internacao:ler");
  const linhas = await db.select({ i: internacao, paciente: cidadao.nome, nascimento: cidadao.nascimento, medico: usuario.nome, setor: leito.setor, codigo: leito.codigo }).from(internacao)
    .innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId)).innerJoin(usuario, eq(usuario.id, internacao.medicoId)).innerJoin(leito, eq(leito.id, internacao.leitoId))
    .where(and(eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"), isNull(internacao.excluidoEm))).orderBy(asc(leito.setor), asc(leito.codigo));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  const pront = linhas.length ? new Map((await db.select({ c: prontuarioNumero.cidadaoId, n: prontuarioNumero.numero }).from(prontuarioNumero).where(and(eq(prontuarioNumero.estabelecimentoId, ator.estabelecimentoId), isNull(prontuarioNumero.excluidoEm), inArray(prontuarioNumero.cidadaoId, linhas.map((l) => l.i.cidadaoId))))).map((x) => [x.c, x.n])) : new Map<string, string>();
  const agora = Date.now();
  return linhas.map((l) => ({
    prontuario: pront.get(l.i.cidadaoId) ?? null,
    internacaoId: l.i.id, cidadaoId: l.i.cidadaoId, paciente: l.paciente, medico: l.medico, medicoId: l.i.medicoId, leito: `${l.setor} · ${l.codigo}`,
    admitidoEm: l.i.admitidoEm, dias: Math.max(1, Math.ceil((agora - l.i.admitidoEm.getTime()) / 86400000)),
    idade: Math.floor((agora - new Date(`${l.nascimento}T12:00:00Z`).getTime()) / (365.25 * 86400000)),
  }));
}

/** Médicos com acesso ao estabelecimento (perfil MEDICO ou CBO 225xxx migrado). */
export async function medicosDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "internacao:ler");
  return db
    .selectDistinct({ id: usuario.id, nome: usuario.nome })
    .from(acesso)
    .innerJoin(usuario, eq(usuario.id, acesso.usuarioId))
    .where(
      and(
        eq(acesso.estabelecimentoId, ator.estabelecimentoId),
        eq(usuario.ativo, true),
        isNull(usuario.excluidoEm),
        isNull(acesso.excluidoEm),
        or(eq(acesso.perfil, "MEDICO"), sql`${usuario.cbo} LIKE '225%'`),
      ),
    )
    .orderBy(asc(usuario.nome));
}

/** Transfere o profissional responsável pela internação (Transf. Prof. Resp. do SIGSS). */
export async function transferirResponsavel(db: Db, ator: Ator, internacaoId: string, novoMedicoId: string) {
  exigir(ator.perfil, "internacao:gerir");
  z.uuid().parse(internacaoId); z.uuid().parse(novoMedicoId);
  return db.transaction(async (tx) => {
    const [i] = await tx.select().from(internacao).where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"), isNull(internacao.excluidoEm)));
    if (!i) throw new Error("Internação ativa não encontrada");
    const [a] = await tx
      .select({ id: acesso.id })
      .from(acesso)
      .innerJoin(usuario, eq(usuario.id, acesso.usuarioId))
      .where(
        and(
          eq(acesso.usuarioId, novoMedicoId),
          eq(acesso.estabelecimentoId, ator.estabelecimentoId),
          eq(usuario.ativo, true),
          isNull(usuario.excluidoEm),
          isNull(acesso.excluidoEm),
          or(eq(acesso.perfil, "MEDICO"), sql`${usuario.cbo} LIKE '225%'`),
        ),
      );
    if (!a) throw new Error("O profissional escolhido não é médico desta unidade");
    await tx.update(internacao).set({ medicoId: novoMedicoId, atualizadoEm: new Date() }).where(eq(internacao.id, internacaoId));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "ALTERACAO", antes: { medicoId: i.medicoId }, depois: { medicoId: novoMedicoId } });
  });
}

/** Laudo para Solicitação/Autorização de Internação Hospitalar (o terceiro impresso mais gerado no SIGSS). Auditado. */
export async function laudoAihParaImpressao(db: Db, ator: Ator, internacaoId: string) {
  exigir(ator.perfil, "internacao:ler");
  z.uuid().parse(internacaoId);
  const [x] = await db.select({ i: internacao, paciente: cidadao.nome, nascimento: cidadao.nascimento, sexo: cidadao.sexo, nomeMae: cidadao.nomeMae, cns: cidadao.cns, cpf: cidadao.cpf, logradouro: cidadao.logradouro, numeroEnd: cidadao.numero, bairro: cidadao.bairro,
      medico: usuario.nome, cnsMedico: usuario.cns, cbo: usuario.cbo, unidade: estabelecimento.nome, cnes: estabelecimento.cnes, leito: leito.codigo, setor: leito.setor })
    .from(internacao).innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId)).innerJoin(usuario, eq(usuario.id, internacao.medicoId)).innerJoin(estabelecimento, eq(estabelecimento.id, internacao.estabelecimentoId)).innerJoin(leito, eq(leito.id, internacao.leitoId))
    .where(and(eq(internacao.id, internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), isNull(internacao.excluidoEm)));
  if (!x) throw new Error("Internação não encontrada");
  const proc = x.i.procedimentoSolicitado ? await buscarProcedimento(db, x.i.procedimentoSolicitado) : null;
  const [resp] = x.i.responsavelId ? await db.select({ nome: cidadao.nome, cns: cidadao.cns, cpf: cidadao.cpf }).from(cidadao).where(eq(cidadao.id, x.i.responsavelId)) : [];
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "internacao", entidadeId: internacaoId, acao: "LEITURA", depois: { impresso: "laudo_aih" } });
  const cidNomes = await descricoesCid(db, [x.i.cidPrincipal, x.i.cidSecundario, x.i.cidCausasAssociadas]);
  return { ...x, procedimentoNome: proc?.nome ?? null, responsavel: resp ?? null, cidNomes };
}
