import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, exameLab, usuario } from "@/db/schema";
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

export async function registrarColeta(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "lab:processar");
  const [e] = await db.update(exameLab).set({ status: "COLETADO", coletadoEm: new Date(), atualizadoEm: new Date() })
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
export async function listarExames(db: Db, ator: Ator, filtro: { cidadaoId?: string; pendentes?: boolean }) {
  exigir(ator.perfil, "lab:ler");
  const cond = [eq(exameLab.estabelecimentoId, ator.estabelecimentoId), isNull(exameLab.excluidoEm)];
  if (filtro.cidadaoId) cond.push(eq(exameLab.cidadaoId, filtro.cidadaoId));
  if (filtro.pendentes) cond.push(inArray(exameLab.status, ["SOLICITADO", "COLETADO"]));
  const itens = await db.select({ e: exameLab, paciente: cidadao.nome }).from(exameLab).innerJoin(cidadao, eq(cidadao.id, exameLab.cidadaoId)).where(and(...cond)).orderBy(desc(exameLab.criadoEm)).limit(100);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "exame_lab", entidadeId: filtro.cidadaoId ?? ator.estabelecimentoId, acao: "LEITURA" });
  return itens;
}
