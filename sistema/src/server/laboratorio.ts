import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, exameLab, exameLabLinha, labModeloLinha, labModeloReferencia, usuario } from "@/db/schema";
import { inicioDoDiaNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { competenciaDe, dataBrasilia, registrarProducao } from "./producao";
import { exigir, pode } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

export const CRITICIDADES = ["NORMAL", "GESTANTE", "URGENCIA"] as const;
export const TIPOS_EXAME = ["LABORATORIAL", "IMAGEM"] as const;
const vazioParaUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const pedidoSchema = z.object({
  cidadaoId: z.uuid(),
  procedimento: z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos"),
  criticidade: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(CRITICIDADES).default("NORMAL")),
  tipo: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.enum(TIPOS_EXAME).default("LABORATORIAL")),
  dataPrevista: z.preprocess(vazioParaUndefined, z.iso.date().optional()),
  horaPrevista: z.preprocess(vazioParaUndefined, z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora prevista inválida (HH:MM)").optional()),
  prestadorDestino: z.preprocess(vazioParaUndefined, z.string().trim().max(150).optional()),
});
export const resultadoSchema = z.object({
  resultado: z.preprocess(vazioParaUndefined, z.string().trim().max(2000).optional()),
  unidade: z.preprocess(vazioParaUndefined, z.string().trim().max(30).optional()),
  referencia: z.preprocess(vazioParaUndefined, z.string().trim().max(100).optional()),
  metodo: z.preprocess(vazioParaUndefined, z.string().trim().max(100).optional()),
  laudoTexto: z.preprocess(vazioParaUndefined, z.string().trim().max(8000).optional()),
}).refine((d) => Boolean(d.resultado || d.laudoTexto), { message: "Informe o resultado", path: ["resultado"] });

/** Grupo 02.02 = diagnóstico laboratorial; demais códigos 02.* = exames de imagem / apoio diagnóstico. */
export async function solicitarExame(db: Db, ator: Ator, entrada: z.input<typeof pedidoSchema>) {
  exigir(ator.perfil, "lab:solicitar");
  const d = pedidoSchema.parse(entrada);
  if (d.tipo === "LABORATORIAL" && !d.procedimento.startsWith("0202")) {
    throw new Error("Procedimento não é de diagnóstico laboratorial (grupo 02.02)");
  }
  if (d.tipo === "IMAGEM" && (!d.procedimento.startsWith("02") || d.procedimento.startsWith("0202"))) {
    throw new Error("Procedimento de imagem/SADT deve pertencer ao grupo 02 (exceto 02.02)");
  }
  const proc = await buscarProcedimento(db, d.procedimento);
  if (!proc) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [e] = await tx.insert(exameLab).values({
      ...d,
      dataPrevista: d.dataPrevista ?? null,
      horaPrevista: d.horaPrevista ?? null,
      prestadorDestino: d.prestadorDestino ?? null,
      nomeExame: proc.nome,
      estabelecimentoId: ator.estabelecimentoId,
      solicitanteId: ator.usuarioId,
    }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: e.id, acao: "INCLUSAO", depois: { id: e.id, procedimento: d.procedimento, tipo: d.tipo } });
    return e;
  });
}

export const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const MATERIAIS = ["SANGUE", "URINA", "FEZES", "ESCARRO", "SECRECAO", "SORO", "SWAB", "OUTRO"] as const;

export async function registrarColeta(db: Db, ator: Ator, id: string, material?: string) {
  exigir(ator.perfil, "lab:processar");
  const mat = z.preprocess((v) => (v === "" ? undefined : v), z.enum(MATERIAIS).optional()).parse(material);
  const [e] = await db.update(exameLab).set({ status: "COLETADO", material: mat ?? null, coletadoEm: new Date(), atualizadoEm: new Date() })
    .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), eq(exameLab.status, "SOLICITADO"), isNull(exameLab.excluidoEm))).returning();
  if (!e) throw new Error("Pedido não encontrado ou já coletado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: id, acao: "ALTERACAO", antes: { status: "SOLICITADO" }, depois: { status: "COLETADO" } });
  return e;
}

/** Resultado só após a coleta; depois de lançado fica imutável. */
export async function lancarResultado(db: Db, ator: Ator, id: string, entrada: z.input<typeof resultadoSchema>) {
  exigir(ator.perfil, "lab:processar");
  return liberar(db, ator, id, resultadoSchema.parse(entrada));
}

async function liberar(db: Db, ator: Ator, id: string, d: z.output<typeof resultadoSchema>, linhas: (typeof exameLabLinha.$inferInsert)[] = []) {
  const agora = new Date();
  const resultadoResumo = d.resultado ?? (d.laudoTexto ? d.laudoTexto.slice(0, 200) : "");
  const e = await db.transaction(async (tx) => {
    const [x] = await tx.update(exameLab).set({
      ...d,
      resultado: resultadoResumo,
      laudoTexto: d.laudoTexto ?? null,
      status: "RESULTADO",
      resultadoPorId: ator.usuarioId,
      resultadoEm: agora,
      atualizadoEm: agora,
    })
      .where(and(
        eq(exameLab.id, id),
        eq(exameLab.estabelecimentoId, ator.estabelecimentoId),
        isNull(exameLab.excluidoEm),
        or(
          and(eq(exameLab.tipo, "LABORATORIAL"), eq(exameLab.status, "COLETADO")),
          and(eq(exameLab.tipo, "IMAGEM"), inArray(exameLab.status, ["SOLICITADO", "COLETADO"])),
        ),
      )).returning();
    if (!x) throw new Error("Pedido não encontrado, sem coleta registrada ou resultado já lançado");
    if (linhas.length) await tx.insert(exameLabLinha).values(linhas.map((l) => ({ ...l, exameId: id })));
    // Exame com resultado liberado é produção do LABORATÓRIO (CNES de quem executou), executada pelo profissional que liberou.
    const [prof] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, ator.usuarioId));
    await registrarProducao(tx as unknown as Db, [{
      chave: `EXAME:${id}`, estabelecimentoId: x.estabelecimentoId, cidadaoId: x.cidadaoId, profissionalId: ator.usuarioId, cnsProfissional: prof?.cns ?? null,
      cbo: prof?.cbo ?? null, data: dataBrasilia(agora), procedimento: x.procedimento, origem: "EXAME", competenciaApresentacao: competenciaDe(agora),
    }]);
    return x;
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: id, acao: "ALTERACAO", antes: { status: e.coletadoEm ? "COLETADO" : "SOLICITADO" }, depois: { status: "RESULTADO" } });
  return e;
}

/** Fila do laboratório (pedidos sem resultado) ou exames de um paciente. Leitura auditada. */
export async function listarExames(db: Db, ator: Ator, filtro: { cidadaoId?: string; pendentes?: boolean; aEntregar?: boolean; tipo?: (typeof TIPOS_EXAME)[number] }) {
  exigir(ator.perfil, "lab:ler");
  const cond = [eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm)];
  if (filtro.cidadaoId) cond.push(eq(exameLab.cidadaoId, filtro.cidadaoId));
  if (filtro.pendentes) cond.push(inArray(exameLab.status, ["SOLICITADO", "COLETADO"]));
  if (filtro.aEntregar) cond.push(eq(exameLab.status, "RESULTADO"));
  if (filtro.tipo) cond.push(eq(exameLab.tipo, filtro.tipo));
  const itens = await db.select({ e: exameLab, paciente: cidadao.nome }).from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId)).where(and(...cond)).orderBy(sql`case ${exameLab.criticidade} when 'URGENCIA' then 0 when 'GESTANTE' then 1 else 2 end`, desc(exameLab.criadoEm)).limit(100); // urgência e gestante primeiro
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: filtro.cidadaoId ?? ator.estabelecimentoId, acao: "LEITURA" });
  return itens;
}

export async function listarExamesPaginado(
  db: Db,
  ator: Ator,
  filtro: { cidadaoId?: string; pendentes?: boolean; aEntregar?: boolean } = {},
  pag: { pagina?: number; porPagina?: number } = {},
) {
  exigir(ator.perfil, "lab:ler");
  const pagina = Math.max(1, Math.trunc(pag.pagina ?? 1));
  const porPagina = Math.min(200, Math.max(1, Math.trunc(pag.porPagina ?? 50)));
  const cond = [eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm)];
  if (filtro.cidadaoId) cond.push(eq(exameLab.cidadaoId, filtro.cidadaoId));
  if (filtro.pendentes) cond.push(inArray(exameLab.status, ["SOLICITADO", "COLETADO"]));
  if (filtro.aEntregar) cond.push(eq(exameLab.status, "RESULTADO"));
  const where = and(...cond);
  const [itens, [{ total }]] = await Promise.all([
    db
      .select({ e: exameLab, paciente: cidadao.nome })
      .from(exameLab)
      .innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId))
      .where(where)
      .orderBy(sql`case ${exameLab.criticidade} when 'URGENCIA' then 0 when 'GESTANTE' then 1 else 2 end`, desc(exameLab.criadoEm))
      .limit(porPagina)
      .offset((pagina - 1) * porPagina),
    db.select({ total: sql<number>`count(*)::int` }).from(exameLab).where(where),
  ]);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "exame_lab", entidadeId: filtro.cidadaoId ?? ator.estabelecimentoId, acao: "LEITURA" });
  return { itens, total, pagina, porPagina };
}

/** Cancela (ou marca como faltante) um exame ainda sem resultado. */
export async function cancelarExame(db: Db, ator: Ator, id: string, motivo: string) {
  exigir(ator.perfil, "lab:processar");
  z.uuid().parse(id);
  const m = z.string().trim().min(3, "Informe o motivo").max(200).parse(motivo);
  return db.transaction(async (tx) => {
    const [antes] = await tx
      .select({ id: exameLab.id, status: exameLab.status })
      .from(exameLab)
      .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), inArray(exameLab.status, ["SOLICITADO", "COLETADO"]), isNull(exameLab.excluidoEm)))
      .for("update");
    if (!antes) throw new Error("Exame não encontrado ou já com resultado");
    const [e] = await tx
      .update(exameLab)
      .set({ status: "CANCELADO", motivoCancelamento: m, atualizadoEm: new Date() })
      .where(eq(exameLab.id, id))
      .returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "exame_lab",
      entidadeId: id,
      acao: "ALTERACAO",
      antes: { status: antes.status },
      depois: { status: "CANCELADO", motivo: m },
    });
    return e;
  });
}

/** Registra a entrega do resultado ao paciente (botão Entregue do SIGSS). */
export async function entregarResultado(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "lab:processar");
  z.uuid().parse(id);
  return db.transaction(async (tx) => {
    const [e] = await tx
      .update(exameLab)
      .set({ status: "ENTREGUE", entregueEm: new Date(), atualizadoEm: new Date() })
      .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), eq(exameLab.status, "RESULTADO"), isNull(exameLab.excluidoEm)))
      .returning();
    if (!e) throw new Error("Exame sem resultado liberado ou já entregue");
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "exame_lab",
      entidadeId: id,
      acao: "ALTERACAO",
      antes: { status: "RESULTADO" },
      depois: { status: "ENTREGUE" },
    });
    return e;
  });
}

/** Exames do dia por paciente, com totais (qtd, realizados, faltantes, cancelados) como na tela Atendimento de Exame do SIGSS. */
export async function exameDoDia(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "lab:ler");
  const d = z.iso.date().parse(dia);
  const ini = inicioDoDiaNoFuso(d), fim = new Date(ini.getTime() + 86400000);
  const linhas = await db.select({ e: exameLab, paciente: cidadao.nome }).from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId))
    .where(and(eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm), gte(exameLab.criadoEm, ini), lt(exameLab.criadoEm, fim))).orderBy(cidadao.nome);
  const grupos = new Map<string, { cidadaoId: string; paciente: string; total: number; realizados: number; faltantes: number; cancelados: number }>();
  for (const { e, paciente } of linhas) {
    const g = grupos.get(e.cidadaoId) ?? { cidadaoId: e.cidadaoId, paciente, total: 0, realizados: 0, faltantes: 0, cancelados: 0 };
    g.total++;
    if (e.status === "CANCELADO") g.cancelados++; else if (e.status === "RESULTADO" || e.status === "ENTREGUE") g.realizados++; else g.faltantes++;
    grupos.set(e.cidadaoId, g);
  }
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return [...grupos.values()];
}

/** Requisição de exames do paciente (EXAMINATION_REQUIREMENTS): todos os pedidos ainda sem resultado, na mesma folha. Auditada. */
export async function requisicaoParaImpressao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "lab:ler");
  z.uuid().parse(cidadaoId);
  const itens = await db.select({ e: exameLab, solicitante: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo }).from(exameLab).innerJoin(usuario, eq(usuario.id, exameLab.solicitanteId))
    .where(and(eq(exameLab.cidadaoId, cidadaoId), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), inArray(exameLab.status, ["SOLICITADO", "COLETADO"]), isNull(exameLab.excluidoEm))).orderBy(exameLab.nomeExame);
  if (!itens.length) throw new Error("Nenhum exame pendente para este paciente");
  const [c] = await db.select({ nome: cidadao.nome, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao).where(eq(cidadao.id, cidadaoId));
  const [u] = await db.select({ nome: estabelecimento.nome, cnes: estabelecimento.cnes }).from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: cidadaoId, acao: "LEITURA" });
  return { paciente: c, unidade: u, hoje: hojeBr().split("-").reverse().join("/"), itens, solicitante: itens[0].solicitante, cnsProf: itens[0].cnsProf, cbo: itens[0].cbo };
}

/** Laudo (resultado liberado) de um exame para impressão (EXAM_DIAGNOSTIC). Auditado. */
export async function laudoParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "lab:ler");
  z.uuid().parse(id);
  const [x] = await db.select({ e: exameLab, paciente: cidadao.nome, cpf: cidadao.cpf, cns: cidadao.cns, liberou: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId)).innerJoin(estabelecimento, eq(estabelecimento.id, exameLab.estabelecimentoId)).leftJoin(usuario, eq(usuario.id, exameLab.resultadoPorId))
    .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), inArray(exameLab.status, ["RESULTADO", "ENTREGUE"]), isNull(exameLab.excluidoEm)));
  if (!x) throw new Error("Exame sem resultado liberado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: id, acao: "LEITURA" });
  return x;
}

// ---- Resultado estruturado (modelo de laudo por exame, como no SIGSS) ----

/** Converte "1.234,5" ou "12,3" em número; null quando não é número puro. */
export function numeroPtBr(v: string): number | null {
  const t = v.trim().replace(/\s/g, "");
  if (!/^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$|^-?\d+\.\d+$/.test(t)) return null;
  const n = Number(/,/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : null;
}
/** Fora da faixa numérica de referência? null quando o valor não é número ou a referência não tem limite numérico. */
export function foraDaFaixa(valor: string, minimo: number | null, maximo: number | null): boolean | null {
  const n = numeroPtBr(valor);
  if (n === null || (minimo === null && maximo === null)) return null;
  return (minimo !== null && n < minimo) || (maximo !== null && n > maximo);
}

export type LinhaModelo = { ordem: number; campo: string; identacao: number; digitavel: boolean; unidade: string | null; valorPadrao: string | null; negrito: boolean; referencia: string | null; minimo: number | null; maximo: number | null };

/** Modelos de laudo dos procedimentos, com a referência que vale para a idade (em dias) e o sexo do paciente: a do sexo vence a de "ambos". */
export async function modelosParaPaciente(db: Db, procedimentos: string[], paciente: { nascimento: string; sexo: string }, dataRef: string): Promise<Map<string, LinhaModelo[]>> {
  const out = new Map<string, LinhaModelo[]>();
  const procs = [...new Set(procedimentos)];
  if (!procs.length) return out;
  const linhas = await db.select().from(labModeloLinha).where(and(inArray(labModeloLinha.procedimento, procs), isNull(labModeloLinha.excluidoEm))).orderBy(asc(labModeloLinha.procedimento), asc(labModeloLinha.ordem));
  if (!linhas.length) return out;
  const refs = await db.select().from(labModeloReferencia).where(inArray(labModeloReferencia.linhaId, linhas.map((l) => l.id)));
  const dias = Math.floor((Date.parse(`${dataRef}T12:00:00Z`) - Date.parse(`${paciente.nascimento}T12:00:00Z`)) / 86400000);
  for (const l of linhas) {
    const validas = refs.filter((r) => r.linhaId === l.id && dias >= r.idadeMinDias && dias <= r.idadeMaxDias && (r.sexo === "A" || r.sexo === paciente.sexo));
    const r = validas.find((x) => x.sexo === paciente.sexo) ?? validas[0];
    const item: LinhaModelo = { ordem: l.ordem, campo: l.campo, identacao: l.identacao, digitavel: l.digitavel, unidade: l.unidade, valorPadrao: l.valorPadrao, negrito: l.negrito,
      referencia: r?.texto ?? null, minimo: r?.minimo == null ? null : Number(r.minimo), maximo: r?.maximo == null ? null : Number(r.maximo) };
    out.set(l.procedimento, [...(out.get(l.procedimento) ?? []), item]);
  }
  return out;
}

export const linhasResultadoSchema = z.object({
  linhas: z.array(z.object({ ordem: z.coerce.number().int().min(0).max(999), valor: z.string().trim().max(200) })).min(1).max(200),
  observacao: z.string().trim().max(500).optional(),
  metodo: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(100).optional()),
});

/**
 * Lança o resultado de um exame que tem modelo de laudo: um valor por parâmetro digitável (ao menos um preenchido). O servidor copia campo, unidade
 * e referência do modelo (o cliente só manda ordem e valor), marca o que está fora da faixa numérica e monta o texto-resumo do resultado.
 */
export async function lancarResultadoEstruturado(db: Db, ator: Ator, id: string, entrada: z.input<typeof linhasResultadoSchema>) {
  exigir(ator.perfil, "lab:processar");
  z.uuid().parse(id);
  const d = linhasResultadoSchema.parse(entrada);
  const [x] = await db.select({ e: exameLab, nascimento: cidadao.nascimento, sexo: cidadao.sexo }).from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId))
    .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), eq(exameLab.status, "COLETADO"), isNull(exameLab.excluidoEm)));
  if (!x) throw new Error("Pedido não encontrado, sem coleta registrada ou resultado já lançado");
  const modelo = (await modelosParaPaciente(db, [x.e.procedimento], x, dataBrasilia(new Date()))).get(x.e.procedimento);
  if (!modelo) throw new Error("Este exame não tem modelo de laudo: lance o resultado em texto");
  const enviados = new Map<number, string>();
  for (const l of d.linhas) {
    if (enviados.has(l.ordem)) throw new Error(`Parâmetro repetido (linha ${l.ordem})`);
    const m = modelo.find((y) => y.ordem === l.ordem);
    if (!m || !m.digitavel) throw new Error(`Linha ${l.ordem} não é um parâmetro deste exame`);
    if (l.valor) enviados.set(l.ordem, l.valor);
  }
  if (enviados.size === 0) throw new Error("Informe o valor de ao menos um parâmetro");
  const linhas = modelo.map((m) => {
    const valor = m.digitavel ? (enviados.get(m.ordem) ?? null) : null;
    return { ordem: m.ordem, campo: m.campo, identacao: m.identacao, negrito: m.negrito, valor, unidade: valor ? m.unidade : null, referencia: valor ? m.referencia : null,
      alterado: valor ? foraDaFaixa(valor, m.minimo, m.maximo) : null } satisfies Omit<typeof exameLabLinha.$inferInsert, "exameId">;
  }).filter((l) => l.valor !== null || modelo.find((m) => m.ordem === l.ordem)!.negrito || !modelo.find((m) => m.ordem === l.ordem)!.digitavel);
  const resumo = linhas.filter((l) => l.valor).map((l) => `${l.campo}: ${l.valor}${l.unidade ? ` ${l.unidade}` : ""}${l.alterado ? " (alterado)" : ""}`).join("; ").slice(0, 2000);
  return liberar(db, ator, id, { resultado: resumo || "ver linhas", unidade: undefined, referencia: undefined, metodo: d.metodo }, linhas as (typeof exameLabLinha.$inferInsert)[]);
}

/** Linhas do resultado estruturado de um exame com resultado liberado, na ordem do laudo. */
export async function linhasDoExame(db: Db, ator: Ator, exameId: string) {
  exigir(ator.perfil, "lab:ler");
  z.uuid().parse(exameId);
  const [x] = await db.select({ id: exameLab.id }).from(exameLab).where(and(eq(exameLab.id, exameId), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm)));
  if (!x) throw new Error("Exame não encontrado");
  return db.select().from(exameLabLinha).where(eq(exameLabLinha.exameId, exameId)).orderBy(asc(exameLabLinha.ordem));
}

/** Modelos de laudo (com a referência do paciente) dos exames coletados ainda sem resultado: o formulário vira uma linha por parâmetro. */
export async function modelosDosExames(db: Db, ator: Ator, exameIds: string[]) {
  exigir(ator.perfil, "lab:ler");
  const out = new Map<string, LinhaModelo[]>();
  if (!exameIds.length) return out;
  const xs = await db.select({ id: exameLab.id, procedimento: exameLab.procedimento, nascimento: cidadao.nascimento, sexo: cidadao.sexo }).from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId))
    .where(and(inArray(exameLab.id, exameIds), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), eq(exameLab.status, "COLETADO"), isNull(exameLab.excluidoEm)));
  const hoje = dataBrasilia(new Date());
  const porPac = new Map<string, Map<string, LinhaModelo[]>>();
  for (const x of xs) {
    const chave = `${x.nascimento}|${x.sexo}`;
    if (!porPac.has(chave)) porPac.set(chave, await modelosParaPaciente(db, xs.filter((y) => `${y.nascimento}|${y.sexo}` === chave).map((y) => y.procedimento), x, hoje));
    const m = porPac.get(chave)!.get(x.procedimento);
    if (m) out.set(x.id, m);
  }
  return out;
}

/** Exames solicitados para o cidadão na unidade atual (para visualização e avaliação no prontuário). */
export async function examesDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  if (!pode(ator.perfil, "lab:ler") && !pode(ator.perfil, "prontuario:ler")) exigir(ator.perfil, "lab:ler");
  z.uuid().parse(cidadaoId);
  const itens = await db.select({
    e: exameLab,
    solicitante: usuario.nome,
    avaliadoPor: sql<string | null>`(select nome from usuario where id = ${exameLab.avaliadoPorId})`,
  })
    .from(exameLab)
    .innerJoin(usuario, eq(usuario.id, exameLab.solicitanteId))
    .where(and(eq(exameLab.cidadaoId, cidadaoId), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm)))
    .orderBy(desc(exameLab.criadoEm))
    .limit(100);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: cidadaoId, acao: "LEITURA" });
  return itens;
}

/** Registra que o profissional clínico avaliou/deu ciência ao resultado do exame no prontuário (SIGSS). */
export async function marcarExameAvaliado(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const agora = new Date();
  return db.transaction(async (tx) => {
    const [e] = await tx.update(exameLab)
      .set({ avaliadoPorId: ator.usuarioId, avaliadoEm: agora, atualizadoEm: agora })
      .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), inArray(exameLab.status, ["RESULTADO", "ENTREGUE"]), isNull(exameLab.excluidoEm)))
      .returning();
    if (!e) throw new Error("Exame não encontrado ou ainda sem resultado liberado");
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "exame_lab",
      entidadeId: id,
      acao: "ALTERACAO",
      depois: { avaliadoPorId: ator.usuarioId, avaliadoEm: agora.toISOString() },
    });
    return e;
  });
}
