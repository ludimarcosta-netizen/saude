import { TIPOS_ENTRADA, type TipoEntrada } from "@/lib/domain/tipos-entrada";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, loteEstoque, movimentacaoEstoque, produto, produtoClasse, receita, receitaItem, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); // data em Brasília

const vazioUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
export const produtoSchema = z.object({
  nome: z.string().trim().min(2).max(200), unidade: z.string().trim().min(1).max(10), controlado: z.coerce.boolean().default(false),
  classeCodigo: z.preprocess(vazioUndef, z.string().trim().min(1).max(20).optional()),
  concentracao: z.preprocess(vazioUndef, z.string().trim().max(60, "Concentração: até 60 caracteres").optional()),
});

export async function criarProduto(db: Db, ator: Ator, entrada: z.input<typeof produtoSchema>) {
  exigir(ator.perfil, "estoque:escrever");
  const d = produtoSchema.parse(entrada);
  if (d.classeCodigo) {
    const [c] = await db.select({ codigo: produtoClasse.codigo }).from(produtoClasse).where(eq(produtoClasse.codigo, d.classeCodigo));
    if (!c) throw new Error("Classe de produto não encontrada");
  }
  const [p] = await db.insert(produto).values({ ...d, classeCodigo: d.classeCodigo ?? null, concentracao: d.concentracao ?? null }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "produto", entidadeId: p.id, acao: "INCLUSAO", depois: p });
  return p;
}

const qtd = z.coerce.number().int().positive().max(1_000_000);

const txtOpc = (max: number) => z.preprocess(vazioUndef, z.string().trim().max(max).optional());
const entradaSchema = z.object({
  produtoId: z.uuid(), lote: z.string().trim().min(1).max(30), validade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), quantidade: qtd,
  tipoEntrada: z.preprocess(vazioUndef, z.enum(Object.keys(TIPOS_ENTRADA) as [TipoEntrada, ...TipoEntrada[]]).optional()),
  notaFiscalNumero: txtOpc(20), notaFiscalSerie: txtOpc(5),
  notaFiscalData: z.preprocess(vazioUndef, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data da nota inválida").optional()),
  notaFiscalValor: z.preprocess(vazioUndef, z.coerce.number().min(0, "Valor da nota inválido").max(100_000_000).optional()),
  valorUnitario: z.preprocess((v) => vazioUndef(typeof v === "string" ? v.replace(",", ".") : v), z.coerce.number().min(0, "Valor unitário inválido").max(10_000_000).optional()),
  fornecedor: txtOpc(120), empenho: txtOpc(30), processoLicitatorio: txtOpc(40), fonteRecurso: txtOpc(60),
}).refine((v) => v.tipoEntrada !== "COMPRA" || (v.notaFiscalNumero && v.fornecedor), { message: "Compra exige número da nota fiscal e fornecedor", path: ["notaFiscalNumero"] })
  .refine((v) => !v.notaFiscalData || v.notaFiscalData <= hoje(), { message: "A data da nota não pode ser futura", path: ["notaFiscalData"] });

/** A unidade controla custo e valor do estoque (R$)? Desligado por padrão (SIGSS valorizava o estoque; aqui é opcional). */
export async function valorEstoqueAtivo(db: Db, ator: Ator): Promise<boolean> {
  exigir(ator.perfil, "estoque:ler");
  const [u] = await db.select({ v: estabelecimento.valorEstoque }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  return u?.v ?? false;
}

/** Liga ou desliga o controle de valores da unidade. Os custos já gravados ficam guardados e voltam a aparecer ao religar. Só administrador; auditado. */
export async function definirValorEstoque(db: Db, ator: Ator, ativo: boolean) {
  exigir(ator.perfil, "usuario:gerir");
  const a = z.boolean().parse(ativo);
  const antes = await valorEstoqueAtivo(db, ator);
  await db.update(estabelecimento).set({ valorEstoque: a, atualizadoEm: new Date() }).where(eq(estabelecimento.id, ator.estabelecimentoId));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "estabelecimento", entidadeId: ator.estabelecimentoId, acao: "ALTERACAO", antes: { valorEstoque: antes }, depois: { valorEstoque: a } });
}

/** Entrada de lote. Com o tipo "Compra" (como no SIGSS) exige nota fiscal e fornecedor; tipo e documento ficam na movimentação, para auditoria. */
export async function registrarEntrada(db: Db, ator: Ator, e: z.input<typeof entradaSchema>) {
  exigir(ator.perfil, "estoque:escrever");
  const d = entradaSchema.parse(e);
  if (d.validade < hoje()) throw new Error("Lote já vencido: entrada recusada");
  if (d.valorUnitario !== undefined && !(await valorEstoqueAtivo(db, ator))) d.valorUnitario = undefined; // controle de valores desligado: o custo informado não é guardado
  return db.transaction(async (tx) => {
    const [pr] = await tx.select().from(produto).where(and(eq(produto.id, d.produtoId), eq(produto.ativo, true), isNull(produto.excluidoEm)));
    if (!pr) throw new Error("Produto inexistente ou inativo");
    const [l] = await tx.insert(loteEstoque)
      .values({ estabelecimentoId: ator.estabelecimentoId, produtoId: d.produtoId, lote: d.lote, validade: d.validade, quantidade: d.quantidade, valorUnitario: d.valorUnitario === undefined ? null : d.valorUnitario.toFixed(4) })
      .onConflictDoUpdate({ target: [loteEstoque.estabelecimentoId, loteEstoque.produtoId, loteEstoque.lote, loteEstoque.validade], set: {
        quantidade: sql`${loteEstoque.quantidade} + ${d.quantidade}`, atualizadoEm: new Date(),
        // custo do lote: média ponderada pelas quantidades quando já havia custo; sem custo informado na entrada, mantém o que existia
        ...(d.valorUnitario === undefined ? {} : { valorUnitario: sql`case when ${loteEstoque.valorUnitario} is null or ${loteEstoque.quantidade} <= 0 then ${d.valorUnitario.toFixed(4)}::numeric else round((${loteEstoque.quantidade} * ${loteEstoque.valorUnitario} + ${d.quantidade} * ${d.valorUnitario.toFixed(4)}::numeric) / (${loteEstoque.quantidade} + ${d.quantidade}), 4) end` }),
      } })
      .returning();
    await tx.insert(movimentacaoEstoque).values({ loteId: l.id, tipo: "ENTRADA", quantidade: d.quantidade, valorUnitario: d.valorUnitario === undefined ? null : d.valorUnitario.toFixed(4), usuarioId: ator.usuarioId, tipoEntrada: d.tipoEntrada ?? null, notaFiscalNumero: d.notaFiscalNumero ?? null, notaFiscalSerie: d.notaFiscalSerie ?? null,
      notaFiscalData: d.notaFiscalData ?? null, notaFiscalValor: d.notaFiscalValor === undefined ? null : d.notaFiscalValor.toFixed(2), fornecedor: d.fornecedor ?? null, empenho: d.empenho ?? null, processoLicitatorio: d.processoLicitatorio ?? null, fonteRecurso: d.fonteRecurso ?? null });
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "lote_estoque", entidadeId: l.id, acao: "INCLUSAO", depois: { produtoId: d.produtoId, lote: d.lote, quantidade: d.quantidade, tipoEntrada: d.tipoEntrada ?? null } });
    return l;
  });
}

export const somarDiasIso = (iso: string, dias: number): string =>
  new Date(Date.parse(`${iso}T12:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);

/**
 * Dispensa pelo critério FEFO (primeiro que vence, primeiro que sai), ignorando lotes vencidos.
 * A baixa é atômica (UPDATE condicional): acessos simultâneos nunca geram saldo negativo.
 */
export async function dispensar(
  db: Db,
  ator: Ator,
  e: { produtoId: string; cidadaoId: string; quantidade: number | string; prescritorId?: string; receitaId?: string; duracaoDias?: number | string },
) {
  exigir(ator.perfil, "estoque:escrever");
  const d = z
    .object({
      produtoId: z.uuid(),
      cidadaoId: z.uuid(),
      quantidade: qtd,
      prescritorId: z.preprocess(vazioUndef, z.uuid("Prescritor inválido").optional()),
      receitaId: z.preprocess(vazioUndef, z.uuid("Receita inválida").optional()),
      duracaoDias: z.preprocess(vazioUndef, z.coerce.number().int().min(1, "Duração entre 1 e 365 dias").max(365, "Duração entre 1 e 365 dias").optional()),
    })
    .parse(e);
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente: dispensação bloqueada");
    const [pr] = await tx.select({ controlado: produto.controlado }).from(produto).where(eq(produto.id, d.produtoId));
    if (!pr) throw new Error("Produto inexistente");
    if (pr.controlado && !d.prescritorId) throw new Error("Medicamento controlado exige o prescritor");
    if (d.prescritorId) {
      const [p] = await tx.select({ id: usuario.id }).from(usuario).where(and(eq(usuario.id, d.prescritorId), eq(usuario.ativo, true), isNull(usuario.excluidoEm)));
      if (!p) throw new Error("Prescritor inexistente ou inativo");
    }
    if (d.receitaId) {
      const [rec] = await tx
        .select({ id: receita.id })
        .from(receita)
        .where(and(eq(receita.id, d.receitaId), eq(receita.cidadaoId, d.cidadaoId), isNull(receita.excluidoEm)));
      if (!rec) throw new Error("Receita não encontrada para este paciente");
    }
    const proximaRetiradaEm = d.duracaoDias ? somarDiasIso(hoje(), d.duracaoDias) : null;
    const lotes = await tx.select().from(loteEstoque)
      .where(and(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), eq(loteEstoque.produtoId, d.produtoId), gt(loteEstoque.quantidade, 0), gte(loteEstoque.validade, hoje())))
      .orderBy(asc(loteEstoque.validade), asc(loteEstoque.lote));
    let falta = d.quantidade;
    const usados: { lote: string; quantidade: number }[] = [];
    for (const l of lotes) {
      if (falta === 0) break;
      const retirar = Math.min(falta, l.quantidade);
      const r = await tx.update(loteEstoque).set({ quantidade: sql`${loteEstoque.quantidade} - ${retirar}`, atualizadoEm: new Date() })
        .where(and(eq(loteEstoque.id, l.id), gte(loteEstoque.quantidade, retirar))).returning({ id: loteEstoque.id });
      if (r.length === 0) continue; // outro acesso consumiu: tenta o próximo lote
      await tx.insert(movimentacaoEstoque).values({
        loteId: l.id,
        tipo: "DISPENSACAO",
        quantidade: retirar,
        valorUnitario: l.valorUnitario,
        cidadaoId: d.cidadaoId,
        usuarioId: ator.usuarioId,
        prescritorId: d.prescritorId ?? null,
        receitaId: d.receitaId ?? null,
        duracaoDias: d.duracaoDias ?? null,
        proximaRetiradaEm,
      });
      usados.push({ lote: l.lote, quantidade: retirar });
      falta -= retirar;
    }
    if (falta > 0) throw new Error("Estoque insuficiente (lotes vencidos não contam)"); // desfaz tudo (transação)
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      entidade: "dispensacao",
      entidadeId: d.cidadaoId,
      acao: "INCLUSAO",
      depois: { produtoId: d.produtoId, usados, prescritorId: d.prescritorId ?? null, receitaId: d.receitaId ?? null, proximaRetiradaEm },
    });
    return usados;
  });
}

/** Receitas do paciente (últimos 180 dias) com saldo já dispensado e alerta de retirada antecipada (SIGSS Farmácia). */
export async function receitasParaDispensacao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "estoque:ler");
  z.uuid().parse(cidadaoId);
  const hojeStr = hoje();
  const corte = somarDiasIso(hojeStr, -180);

  const recs = await db
    .select({
      r: receita,
      prescritorNome: usuario.nome,
    })
    .from(receita)
    .innerJoin(usuario, eq(usuario.id, receita.profissionalId))
    .where(and(eq(receita.cidadaoId, cidadaoId), gte(receita.emitidaEm, corte), isNull(receita.excluidoEm)))
    .orderBy(desc(receita.emitidaEm), desc(receita.criadoEm))
    .limit(20);

  if (!recs.length) {
    await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "receita", entidadeId: cidadaoId, acao: "LEITURA", depois: { dispensacao: true } });
    return [];
  }

  const recIds = recs.map((x) => x.r.id);
  const [itens, dispsRec, ultimasPorPac] = await Promise.all([
    db
      .select({
        it: receitaItem,
        produtoNome: produto.nome,
        controlado: produto.controlado,
      })
      .from(receitaItem)
      .leftJoin(produto, eq(produto.id, receitaItem.produtoId))
      .where(inArray(receitaItem.receitaId, recIds)),
    db
      .select({
        receitaId: movimentacaoEstoque.receitaId,
        produtoId: loteEstoque.produtoId,
        quantidade: movimentacaoEstoque.quantidade,
      })
      .from(movimentacaoEstoque)
      .innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId))
      .where(and(eq(movimentacaoEstoque.tipo, "DISPENSACAO"), inArray(movimentacaoEstoque.receitaId, recIds))),
    db
      .select({
        produtoId: loteEstoque.produtoId,
        proximaRetiradaEm: movimentacaoEstoque.proximaRetiradaEm,
        em: movimentacaoEstoque.em,
      })
      .from(movimentacaoEstoque)
      .innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId))
      .where(and(eq(movimentacaoEstoque.cidadaoId, cidadaoId), eq(movimentacaoEstoque.tipo, "DISPENSACAO")))
      .orderBy(desc(movimentacaoEstoque.em))
      .limit(100),
  ]);

  const dispMap = new Map<string, number>();
  for (const d of dispsRec) {
    if (!d.receitaId) continue;
    const k = `${d.receitaId}:${d.produtoId}`;
    dispMap.set(k, (dispMap.get(k) ?? 0) + d.quantidade);
  }

  const proxMap = new Map<string, string>();
  for (const u of ultimasPorPac) {
    if (u.proximaRetiradaEm && !proxMap.has(u.produtoId)) {
      proxMap.set(u.produtoId, u.proximaRetiradaEm);
    }
  }

  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "receita", entidadeId: cidadaoId, acao: "LEITURA", depois: { dispensacao: true } });

  return recs.map(({ r, prescritorNome }) => {
    const validaAte = somarDiasIso(r.emitidaEm, r.validadeDias);
    const vigente = validaAte >= hojeStr;
    return {
      receitaId: r.id,
      emitidaEm: r.emitidaEm,
      validadeDias: r.validadeDias,
      validaAte,
      vigente,
      usoContinuo: r.usoContinuo,
      tipo: r.tipo,
      prescritorId: r.profissionalId,
      prescritorNome,
      itens: itens
        .filter((x) => x.it.receitaId === r.id)
        .map(({ it, produtoNome, controlado }) => {
          const dispensadoNaReceita = it.produtoId ? (dispMap.get(`${r.id}:${it.produtoId}`) ?? 0) : 0;
          const proximaRetiradaEm = it.produtoId ? (proxMap.get(it.produtoId) ?? null) : null;
          return {
            id: it.id,
            medicamento: it.medicamento,
            produtoId: it.produtoId,
            produtoNome: produtoNome ?? null,
            controlado: controlado ?? false,
            quantidade: it.quantidade,
            dispensadoNaReceita,
            restante: Math.max(0, it.quantidade - dispensadoNaReceita),
            posologia: it.posologia,
            frequenciaDuracao: it.frequenciaDuracao,
            proximaRetiradaEm,
            retiradaAntecipada: Boolean(proximaRetiradaEm && proximaRetiradaEm > hojeStr),
          };
        }),
    };
  });
}

export async function saldo(db: Db, ator: Ator, filtro: { classeCodigo?: string } = {}) {
  exigir(ator.perfil, "estoque:ler");
  return db.select({ produtoId: produto.id, nome: produto.nome, unidade: produto.unidade, controlado: produto.controlado, classeCodigo: produto.classeCodigo, concentracao: produto.concentracao,
      total: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} >= ${hoje()}), 0)::int`,
      vencido: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} < ${hoje()}), 0)::int`,
      proxVencimento: sql<string | null>`min(${loteEstoque.validade}) filter (where ${loteEstoque.quantidade} > 0 and ${loteEstoque.validade} >= ${hoje()})`,
      /** Valor em estoque (lotes dentro da validade com custo) e quantos lotes com saldo estão sem custo: a soma não inclui esses. */
      valor: sql<string | null>`sum(${loteEstoque.quantidade} * ${loteEstoque.valorUnitario}) filter (where ${loteEstoque.validade} >= ${hoje()} and ${loteEstoque.valorUnitario} is not null)`,
      lotesSemCusto: sql<number>`count(*) filter (where ${loteEstoque.quantidade} > 0 and ${loteEstoque.validade} >= ${hoje()} and ${loteEstoque.valorUnitario} is null)::int` })
    .from(produto)
    .leftJoin(loteEstoque, and(eq(loteEstoque.produtoId, produto.id), eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId)))
    .where(and(eq(produto.ativo, true), isNull(produto.excluidoEm), filtro.classeCodigo ? eq(produto.classeCodigo, filtro.classeCodigo) : undefined))
    .groupBy(produto.id).orderBy(asc(produto.nome));
}

export async function saldoPaginado(
  db: Db,
  ator: Ator,
  filtro: { classeCodigo?: string; q?: string } = {},
  pag: { pagina?: number; porPagina?: number } = {},
) {
  exigir(ator.perfil, "estoque:ler");
  const pagina = Math.max(1, Math.trunc(pag.pagina ?? 1));
  const porPagina = Math.min(200, Math.max(1, Math.trunc(pag.porPagina ?? 50)));
  const q = filtro.q?.trim();
  const where = and(
    eq(produto.ativo, true),
    isNull(produto.excluidoEm),
    filtro.classeCodigo ? eq(produto.classeCodigo, filtro.classeCodigo) : undefined,
    q ? sql`lower(${produto.nome}) like ${`%${q.toLowerCase()}%`}` : undefined,
  );
  const [itens, [{ total }]] = await Promise.all([
    db.select({ produtoId: produto.id, nome: produto.nome, unidade: produto.unidade, controlado: produto.controlado, classeCodigo: produto.classeCodigo, concentracao: produto.concentracao,
        total: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} >= ${hoje()}), 0)::int`,
        vencido: sql<number>`coalesce(sum(${loteEstoque.quantidade}) filter (where ${loteEstoque.validade} < ${hoje()}), 0)::int`,
        proxVencimento: sql<string | null>`min(${loteEstoque.validade}) filter (where ${loteEstoque.quantidade} > 0 and ${loteEstoque.validade} >= ${hoje()})`,
        valor: sql<string | null>`sum(${loteEstoque.quantidade} * ${loteEstoque.valorUnitario}) filter (where ${loteEstoque.validade} >= ${hoje()} and ${loteEstoque.valorUnitario} is not null)`,
        lotesSemCusto: sql<number>`count(*) filter (where ${loteEstoque.quantidade} > 0 and ${loteEstoque.validade} >= ${hoje()} and ${loteEstoque.valorUnitario} is null)::int` })
      .from(produto)
      .leftJoin(loteEstoque, and(eq(loteEstoque.produtoId, produto.id), eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId)))
      .where(where)
      .groupBy(produto.id)
      .orderBy(asc(produto.nome))
      .limit(porPagina)
      .offset((pagina - 1) * porPagina),
    db.select({ total: sql<number>`count(*)::int` }).from(produto).where(where),
  ]);
  return { itens, total, pagina, porPagina };
}

export const MOTIVOS_ACERTO = ["INVENTARIO", "PERDA", "VENCIMENTO", "AVARIA", "DOACAO", "DEVOLUCAO", "ESTORNO_CONTROLADO", "OUTRO"] as const;

/**
 * Acerto de estoque (SIGSS: Acerto de Estoque): corrige o saldo de um lote para a quantidade contada.
 * Grava a diferença como movimentação AJUSTE_POSITIVO/AJUSTE_NEGATIVO com motivo obrigatório.
 */
export async function acertarEstoque(db: Db, ator: Ator, e: { loteId: string; quantidadeContada: number | string; motivo: string; observacao?: string }) {
  exigir(ator.perfil, "estoque:escrever");
  const d = z.object({ loteId: z.uuid(), quantidadeContada: z.coerce.number().int().min(0).max(1_000_000), motivo: z.enum(MOTIVOS_ACERTO), observacao: z.string().trim().max(200).optional() }).parse(e);
  return db.transaction(async (tx) => {
    const [l] = await tx.select().from(loteEstoque).where(and(eq(loteEstoque.id, d.loteId), eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId))).for("update");
    if (!l) throw new Error("Lote não encontrado neste estabelecimento");
    const dif = d.quantidadeContada - l.quantidade;
    if (dif === 0) throw new Error("A quantidade contada é igual ao saldo: nada a acertar");
    if (d.motivo === "ESTORNO_CONTROLADO") { // SIGSS: "Acerto de estorno controlado": devolve ao saldo o que saiu por engano de um controlado (Portaria 344): só aumenta e exige justificativa
      const [pr] = await tx.select({ controlado: produto.controlado }).from(produto).where(eq(produto.id, l.produtoId));
      if (!pr?.controlado) throw new Error("Estorno só vale para medicamento controlado");
      if (dif < 0) throw new Error("Estorno aumenta o saldo: a quantidade contada deve ser maior que a atual");
      if ((d.observacao ?? "").length < 5) throw new Error("Estorno de controlado exige a justificativa (observação com ao menos 5 caracteres)");
    }
    await tx.update(loteEstoque).set({ quantidade: d.quantidadeContada, atualizadoEm: new Date() }).where(eq(loteEstoque.id, l.id));
    await tx.insert(movimentacaoEstoque).values({ loteId: l.id, tipo: dif > 0 ? "AJUSTE_POSITIVO" : "AJUSTE_NEGATIVO", quantidade: Math.abs(dif), valorUnitario: l.valorUnitario, usuarioId: ator.usuarioId, motivo: d.observacao ? `${d.motivo}: ${d.observacao}` : d.motivo });
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "lote_estoque", entidadeId: l.id, acao: "ALTERACAO", antes: { quantidade: l.quantidade }, depois: { quantidade: d.quantidadeContada, motivo: d.motivo } });
    return { loteId: l.id, anterior: l.quantidade, atual: d.quantidadeContada };
  });
}

/** Lotes do estabelecimento com saldo (para o acerto). */
export async function lotesDoEstabelecimento(db: Db, ator: Ator) {
  exigir(ator.perfil, "estoque:ler");
  return db.select({ id: loteEstoque.id, produto: produto.nome, lote: loteEstoque.lote, validade: loteEstoque.validade, quantidade: loteEstoque.quantidade })
    .from(loteEstoque).innerJoin(produto, eq(produto.id, loteEstoque.produtoId))
    .where(eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId)).orderBy(asc(produto.nome), asc(loteEstoque.validade));
}

/** Movimentações por período (entradas, saídas e acertos), como a consulta de saídas do SIGSS. */
export async function movimentacoes(db: Db, ator: Ator, f: { de: string; ate: string; produtoId?: string; cidadaoId?: string }) {
  exigir(ator.perfil, "estoque:ler");
  const d = z.object({ de: z.iso.date(), ate: z.iso.date(), produtoId: z.uuid().optional(), cidadaoId: z.uuid().optional() }).parse({ ...f, produtoId: f.produtoId || undefined, cidadaoId: f.cidadaoId || undefined });
  const ini = new Date(`${d.de}T00:00:00-03:00`), fim = new Date(new Date(`${d.ate}T00:00:00-03:00`).getTime() + 86400000);
  const cond = [eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId), gte(movimentacaoEstoque.em, ini), lt(movimentacaoEstoque.em, fim)];
  if (d.produtoId) cond.push(eq(loteEstoque.produtoId, d.produtoId));
  if (d.cidadaoId) cond.push(eq(movimentacaoEstoque.cidadaoId, d.cidadaoId)); // saídas por paciente (SIGSS: saidaProdutosAnaliticoPac)
  const r = await db.select({ id: movimentacaoEstoque.id, valorUnitario: movimentacaoEstoque.valorUnitario, em: movimentacaoEstoque.em, tipo: movimentacaoEstoque.tipo, quantidade: movimentacaoEstoque.quantidade, motivo: movimentacaoEstoque.motivo, tipoEntrada: movimentacaoEstoque.tipoEntrada, notaFiscalNumero: movimentacaoEstoque.notaFiscalNumero, fornecedor: movimentacaoEstoque.fornecedor, produto: produto.nome, lote: loteEstoque.lote, responsavel: usuario.nome, paciente: cidadao.nome })
    .from(movimentacaoEstoque).innerJoin(loteEstoque, eq(loteEstoque.id, movimentacaoEstoque.loteId)).innerJoin(produto, eq(produto.id, loteEstoque.produtoId))
    .innerJoin(usuario, eq(usuario.id, movimentacaoEstoque.usuarioId)).leftJoin(cidadao, eq(cidadao.id, movimentacaoEstoque.cidadaoId))
    .where(and(...cond)).orderBy(desc(movimentacaoEstoque.em)).limit(500);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "movimentacao_estoque", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return r;
}

/** Classes de produto (32), para o cadastro do produto e o filtro do saldo. */
export async function classesDeProduto(db: Db, ator: Ator) {
  exigir(ator.perfil, "estoque:ler");
  return db.select().from(produtoClasse).orderBy(asc(produtoClasse.nome));
}

export const correcaoLoteSchema = z.object({
  loteId: z.uuid(),
  novaValidade: z.preprocess(vazioUndef, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Validade inválida").optional()),
  novoNome: z.preprocess(vazioUndef, z.string().trim().min(1).max(30, "Lote: até 30 caracteres").optional()),
  observacao: z.string().trim().min(3, "Informe o motivo da correção").max(200),
});

/**
 * Corrige a validade e/ou o nome do lote sem mexer na quantidade (SIGSS: acertos "Ajustar validade" e "Alterar nome do lote"). Recusa mudança nula e colisão com outro lote do mesmo
 * produto (mesmo nome e validade) e fica na auditoria com o valor anterior.
 */
export async function corrigirLote(db: Db, ator: Ator, entrada: z.input<typeof correcaoLoteSchema>) {
  exigir(ator.perfil, "estoque:escrever");
  const d = correcaoLoteSchema.parse(entrada);
  if (d.novaValidade && d.novaValidade < "2000-01-01") throw new Error("Validade inválida");
  return db.transaction(async (tx) => {
    const [l] = await tx.select().from(loteEstoque).where(and(eq(loteEstoque.id, d.loteId), eq(loteEstoque.estabelecimentoId, ator.estabelecimentoId))).for("update");
    if (!l) throw new Error("Lote não encontrado neste estabelecimento");
    const validade = d.novaValidade ?? l.validade, nome = d.novoNome ?? l.lote;
    if (validade === l.validade && nome === l.lote) throw new Error("Nada a corrigir: a validade e o nome informados são os atuais");
    const [colide] = await tx.select({ id: loteEstoque.id }).from(loteEstoque).where(and(eq(loteEstoque.estabelecimentoId, l.estabelecimentoId), eq(loteEstoque.produtoId, l.produtoId), eq(loteEstoque.lote, nome), eq(loteEstoque.validade, validade), ne(loteEstoque.id, l.id)));
    if (colide) throw new Error("Já existe outro lote deste produto com este nome e validade");
    const [novo] = await tx.update(loteEstoque).set({ validade, lote: nome, atualizadoEm: new Date() }).where(eq(loteEstoque.id, l.id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "lote_estoque", entidadeId: l.id, acao: "ALTERACAO", antes: { lote: l.lote, validade: l.validade }, depois: { lote: nome, validade, motivo: d.observacao } });
    return novo;
  });
}
