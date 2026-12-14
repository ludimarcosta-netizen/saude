import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, produto, receita, receitaItem, usuario, atendimento } from "@/db/schema";
import { hojeNoFuso } from "@/lib/domain/data-hora";
import { CODIGOS_TIPO_RECEITA } from "@/lib/domain/tipos-receita";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const itemSchema = z.object({
  medicamento: z.string().trim().min(2, "Informe o medicamento").max(200),
  concentracao: z.string().trim().max(100).optional(),
  posologia: z.string().trim().min(2, "Informe a posologia").max(500),
  viaAdministracao: z.string().trim().max(60).optional(),
  frequenciaDuracao: z.string().trim().max(120).optional(),
  quantidade: z.coerce.number().int().min(1, "Quantidade deve ser ao menos 1").max(9999),
  produtoId: z.uuid().optional(),
});
export const receitaSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.uuid().optional(),
  validadeDias: z.coerce.number().int().min(1).max(365).default(30),
  usoContinuo: z.coerce.boolean().default(false),
  /** Sem informar: CONTROLE_ESPECIAL se algum item for de produto controlado; senão COMUM. */
  tipo: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(CODIGOS_TIPO_RECEITA).optional()),
  itens: z.array(itemSchema).min(1, "Inclua ao menos um medicamento").max(20),
});

export async function emitirReceita(db: Db, ator: Ator, entrada: z.input<typeof receitaSchema>) {
  exigir(ator.perfil, "prescricao:escrever");
  const d = receitaSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  if (d.atendimentoId) {
    const [a] = await db.select({ c: atendimento.cidadaoId }).from(atendimento).where(and(eq(atendimento.id, d.atendimentoId), isNull(atendimento.excluidoEm)));
    if (a?.c !== d.cidadaoId) throw new Error("Atendimento não pertence ao cidadão");
  }
  const itens = await Promise.all(d.itens.map(async (i) => {
    if (i.produtoId) {
      const [p] = await db.select({ id: produto.id }).from(produto).where(and(eq(produto.id, i.produtoId), eq(produto.ativo, true), isNull(produto.excluidoEm)));
      if (!p) throw new Error(`Produto de "${i.medicamento}" não existe ou está inativo`);
      return i;
    }
    // sem produto informado: liga ao estoque só se o nome bater exatamente (sem diferenciar maiúsculas); senão fica texto livre
    const [p] = await db.select({ id: produto.id }).from(produto).where(and(sql`lower(${produto.nome}) = lower(${i.medicamento})`, eq(produto.ativo, true), isNull(produto.excluidoEm))).limit(1);
    return p ? { ...i, produtoId: p.id } : i;
  }));
  const idsProduto = itens.flatMap((i) => (i.produtoId ? [i.produtoId] : []));
  const controlado = idsProduto.length ? (await db.select({ id: produto.id }).from(produto).where(and(inArray(produto.id, idsProduto), eq(produto.controlado, true)))).length > 0 : false;
  const tipo = d.tipo ?? (controlado ? "CONTROLE_ESPECIAL" : "COMUM");
  return db.transaction(async (tx) => {
    const [r] = await tx.insert(receita).values({ cidadaoId: d.cidadaoId, atendimentoId: d.atendimentoId, validadeDias: d.validadeDias, usoContinuo: d.usoContinuo, tipo, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, emitidaEm: hojeNoFuso() }).returning();
    await tx.insert(receitaItem).values(itens.map((i) => ({ ...i, receitaId: r.id })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "receita", entidadeId: r.id, acao: "INCLUSAO", depois: { id: r.id, cidadaoId: d.cidadaoId, itens: itens.length, vinculadosAoEstoque: itens.filter((i) => i.produtoId).length } });
    return r;
  });
}

export async function receitasDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const rs = await db.select().from(receita).where(and(eq(receita.cidadaoId, cidadaoId), isNull(receita.excluidoEm))).orderBy(desc(receita.emitidaEm), desc(receita.criadoEm)).limit(30);
  const itens = rs.length ? await db.select().from(receitaItem).where(inArray(receitaItem.receitaId, rs.map((r) => r.id))) : [];
  return rs.map((r) => ({ r, itens: itens.filter((i) => i.receitaId === r.id) }));
}

/** Nomes dos produtos ativos para sugerir no formulário de receita (liga o item ao estoque). */
export async function nomesDeProdutos(db: Db, ator: Ator): Promise<string[]> {
  exigir(ator.perfil, "prontuario:escrever");
  const r = await db.select({ nome: produto.nome }).from(produto).where(and(eq(produto.ativo, true), isNull(produto.excluidoEm))).orderBy(produto.nome).limit(2000);
  return r.map((x) => x.nome);
}

/** Dados para imprimir a receita (paciente, prescritor e unidade). A impressão é auditada. */
export async function receitaParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(id);
  const [x] = await db.select({ r: receita, paciente: cidadao.nome, cpf: cidadao.cpf, cns: cidadao.cns, profissional: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(receita).innerJoin(cidadao, eq(cidadao.id, receita.cidadaoId)).innerJoin(usuario, eq(usuario.id, receita.profissionalId)).innerJoin(estabelecimento, eq(estabelecimento.id, receita.estabelecimentoId))
    .where(and(eq(receita.id, id), eq(receita.estabelecimentoId, ator.estabelecimentoId), isNull(receita.excluidoEm)));
  if (!x) throw new Error("Receita não encontrada");
  const itens = await db.select().from(receitaItem).where(eq(receitaItem.receitaId, id));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "receita", entidadeId: id, acao: "LEITURA" });
  return { ...x, itens };
}
