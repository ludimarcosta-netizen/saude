import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { sigtapOcupacao, sigtapProcedimento, sigtapProcedimentoOcupacao } from "@/db/schema";
import type { TabelaSigtap } from "@/lib/integracoes/sigtap/carga";

const LOTE = 5000;
async function inserirEmLotes<T extends object>(tx: Db, tabela: Parameters<Db["insert"]>[0], linhas: T[]) {
  for (let i = 0; i < linhas.length; i += LOTE) await tx.insert(tabela).values(linhas.slice(i, i + LOTE) as never);
}

/** Substitui a tabela SIGTAP inteira numa transação (tudo ou nada). Retorna contagens. */
export async function importarSigtap(db: Db, t: TabelaSigtap) {
  await db.transaction(async (tx) => {
    await tx.delete(sigtapProcedimentoOcupacao);
    await tx.delete(sigtapOcupacao);
    await tx.delete(sigtapProcedimento);
    await inserirEmLotes(tx as unknown as Db, sigtapProcedimento, t.procedimentos);
    await inserirEmLotes(tx as unknown as Db, sigtapOcupacao, t.ocupacoes);
    await inserirEmLotes(tx as unknown as Db, sigtapProcedimentoOcupacao, t.procedimentoOcupacao);
  });
  return { procedimentos: t.procedimentos.length, ocupacoes: t.ocupacoes.length, vinculos: t.procedimentoOcupacao.length };
}

export async function procedimento(db: Db, codigo: string) {
  const [p] = await db.select().from(sigtapProcedimento).where(eq(sigtapProcedimento.codigo, codigo));
  return p ?? null;
}

/** O CBO do profissional pode executar o procedimento? Sem vínculos carregados, retorna null (não verificável). */
export async function cboPodeExecutar(db: Db, codigo: string, cbo: string): Promise<boolean | null> {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(sigtapProcedimentoOcupacao).where(eq(sigtapProcedimentoOcupacao.procedimento, codigo));
  if (n === 0) return null;
  const [v] = await db.select().from(sigtapProcedimentoOcupacao).where(and(eq(sigtapProcedimentoOcupacao.procedimento, codigo), eq(sigtapProcedimentoOcupacao.ocupacao, cbo)));
  return !!v;
}
