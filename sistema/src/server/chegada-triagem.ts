import { and, asc, eq, gte, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, chegadaTriagem, triagem } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
export const chegadaSchema = z.object({ cidadaoId: z.uuid("Escolha o paciente"), acompanhante: z.preprocess(vazio, z.string().trim().max(120).optional()) });
const limites = (dia: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data inválida"); const ini = new Date(`${dia}T00:00:00-03:00`); return [ini, new Date(ini.getTime() + 86400000)] as const; };

/** Registra a chegada do paciente para a triagem do dia. Um paciente não entra duas vezes na fila no mesmo dia enquanto estiver aguardando. */
export async function registrarChegada(db: Db, ator: Ator, entrada: z.input<typeof chegadaSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = chegadaSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  const [ini, fim] = limites(new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10));
  const [ja] = await db.select({ id: chegadaTriagem.id }).from(chegadaTriagem).where(and(eq(chegadaTriagem.cidadaoId, d.cidadaoId), eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), gte(chegadaTriagem.chegouEm, ini), lt(chegadaTriagem.chegouEm, fim), eq(chegadaTriagem.faltante, false), isNull(chegadaTriagem.saiuEm), isNull(chegadaTriagem.excluidoEm)));
  if (ja) throw new Error("Paciente já registrou chegada hoje");
  const [x] = await db.insert(chegadaTriagem).values({ cidadaoId: d.cidadaoId, acompanhante: d.acompanhante ?? null, estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: x.id, acao: "INCLUSAO", depois: { cidadaoId: d.cidadaoId } });
  return x;
}

async function marcar(db: Db, ator: Ator, id: string, set: Partial<typeof chegadaTriagem.$inferInsert>, acao: string) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  const [x] = await db.update(chegadaTriagem).set({ ...set, atualizadoEm: new Date() })
    .where(and(eq(chegadaTriagem.id, id), eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), eq(chegadaTriagem.faltante, false), isNull(chegadaTriagem.saiuEm), isNull(chegadaTriagem.excluidoEm))).returning();
  if (!x) throw new Error("Chegada não encontrada ou já encerrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: id, acao: "ALTERACAO", depois: { acao } });
  return x;
}
export const marcarFaltante = (db: Db, ator: Ator, id: string) => marcar(db, ator, id, { faltante: true }, "FALTANTE");
export const registrarSaida = (db: Db, ator: Ator, id: string) => marcar(db, ator, id, { saiuEm: new Date() }, "SAIDA");

/** Chegadas do dia com a situação da triagem: AGUARDANDO_TRIAGEM, TRIADO (há medida/risco após a chegada), FALTANTE ou SAIU. */
export async function chegadasDoDia(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "cidadao:ler");
  const [ini, fim] = limites(dia);
  const [ch, tri] = await Promise.all([
    db.select({ c: chegadaTriagem, nome: cidadao.nome }).from(chegadaTriagem).innerJoin(cidadao, eq(cidadao.id, chegadaTriagem.cidadaoId))
      .where(and(eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), gte(chegadaTriagem.chegouEm, ini), lt(chegadaTriagem.chegouEm, fim), isNull(chegadaTriagem.excluidoEm))).orderBy(asc(chegadaTriagem.chegouEm)),
    db.select({ c: triagem.cidadaoId, em: triagem.medidaEm, risco: triagem.risco }).from(triagem)
      .where(and(eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm))),
  ]);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return ch.map(({ c, nome }) => {
    const t = tri.filter((x) => x.c === c.cidadaoId && x.em >= c.chegouEm).sort((a, b) => b.em.getTime() - a.em.getTime())[0];
    const situacao = c.faltante ? "FALTANTE" : c.saiuEm ? "SAIU" : t ? "TRIADO" : "AGUARDANDO_TRIAGEM";
    return { ...c, nome, situacao, risco: t?.risco ?? null };
  });
}
