import { and, desc, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, exameLab, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { competenciaDe, dataBrasilia, registrarProducao } from "./producao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

export const pedidoSchema = z.object({ cidadaoId: z.uuid(), procedimento: z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos") });
export const resultadoSchema = z.object({
  resultado: z.string().trim().min(1, "Informe o resultado").max(2000),
  unidade: z.string().trim().max(30).optional(),
  referencia: z.string().trim().max(100).optional(),
});

/** Só procedimentos do grupo 02.02 (diagnóstico laboratorial) da SIGTAP podem ser pedidos. */
export async function solicitarExame(db: Db, ator: Ator, entrada: z.input<typeof pedidoSchema>) {
  exigir(ator.perfil, "lab:solicitar");
  const d = pedidoSchema.parse(entrada);
  if (!d.procedimento.startsWith("0202")) throw new Error("Procedimento não é de diagnóstico laboratorial (grupo 02.02)");
  const proc = await buscarProcedimento(db, d.procedimento);
  if (!proc) throw new Error("Procedimento não existe na tabela SIGTAP carregada");
  return db.transaction(async (tx) => {
    const [c] = await tx.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [e] = await tx.insert(exameLab).values({ ...d, nomeExame: proc.nome, estabelecimentoId: ator.estabelecimentoId, solicitanteId: ator.usuarioId }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: e.id, acao: "INCLUSAO", depois: { id: e.id, procedimento: d.procedimento } });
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
  const d = resultadoSchema.parse(entrada);
  const agora = new Date();
  const e = await db.transaction(async (tx) => {
    const [x] = await tx.update(exameLab).set({ ...d, status: "RESULTADO", resultadoPorId: ator.usuarioId, resultadoEm: agora, atualizadoEm: agora })
      .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), eq(exameLab.status, "COLETADO"), isNull(exameLab.excluidoEm))).returning();
    if (!x) throw new Error("Pedido não encontrado, sem coleta registrada ou resultado já lançado");
    // Exame com resultado liberado é produção do LABORATÓRIO (CNES de quem executou), executada pelo profissional que liberou.
    const [prof] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, ator.usuarioId));
    await registrarProducao(tx as unknown as Db, [{
      chave: `EXAME:${id}`, estabelecimentoId: x.estabelecimentoId, cidadaoId: x.cidadaoId, profissionalId: ator.usuarioId, cnsProfissional: prof?.cns ?? null,
      cbo: prof?.cbo ?? null, data: dataBrasilia(agora), procedimento: x.procedimento, origem: "EXAME", competenciaApresentacao: competenciaDe(agora),
    }]);
    return x;
  });
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: id, acao: "ALTERACAO", antes: { status: "COLETADO" }, depois: { status: "RESULTADO" } });
  return e;
}

/** Fila do laboratório (pedidos sem resultado) ou exames de um paciente. Leitura auditada. */
export async function listarExames(db: Db, ator: Ator, filtro: { cidadaoId?: string; pendentes?: boolean; aEntregar?: boolean }) {
  exigir(ator.perfil, "lab:ler");
  const cond = [eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm)];
  if (filtro.cidadaoId) cond.push(eq(exameLab.cidadaoId, filtro.cidadaoId));
  if (filtro.pendentes) cond.push(inArray(exameLab.status, ["SOLICITADO", "COLETADO"]));
  if (filtro.aEntregar) cond.push(eq(exameLab.status, "RESULTADO"));
  const itens = await db.select({ e: exameLab, paciente: cidadao.nome }).from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId)).where(and(...cond)).orderBy(desc(exameLab.criadoEm)).limit(100);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: filtro.cidadaoId ?? ator.estabelecimentoId, acao: "LEITURA" });
  return itens;
}

/** Cancela (ou marca como faltante) um exame ainda sem resultado. */
export async function cancelarExame(db: Db, ator: Ator, id: string, motivo: string) {
  exigir(ator.perfil, "lab:processar");
  const m = z.string().trim().min(3, "Informe o motivo").max(200).parse(motivo);
  const [e] = await db.update(exameLab).set({ status: "CANCELADO", motivoCancelamento: m, atualizadoEm: new Date() })
    .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), inArray(exameLab.status, ["SOLICITADO", "COLETADO"]), isNull(exameLab.excluidoEm))).returning();
  if (!e) throw new Error("Exame não encontrado ou já com resultado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: id, acao: "ALTERACAO", antes: { status: e.status }, depois: { status: "CANCELADO", motivo: m } });
  return e;
}

/** Registra a entrega do resultado ao paciente (botão Entregue do SIGSS). */
export async function entregarResultado(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "lab:processar");
  const [e] = await db.update(exameLab).set({ status: "ENTREGUE", entregueEm: new Date(), atualizadoEm: new Date() })
    .where(and(eq(exameLab.id, id), eq(exameLab.estabelecimentoId, ator.estabelecimentoId), eq(exameLab.status, "RESULTADO"), isNull(exameLab.excluidoEm))).returning();
  if (!e) throw new Error("Exame sem resultado liberado ou já entregue");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: id, acao: "ALTERACAO", antes: { status: "RESULTADO" }, depois: { status: "ENTREGUE" } });
  return e;
}

/** Exames do dia por paciente, com totais (qtd, realizados, faltantes, cancelados) como na tela Atendimento de Exame do SIGSS. */
export async function exameDoDia(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "lab:ler");
  const d = z.iso.date().parse(dia);
  const ini = new Date(`${d}T00:00:00-03:00`), fim = new Date(ini.getTime() + 86400000);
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
