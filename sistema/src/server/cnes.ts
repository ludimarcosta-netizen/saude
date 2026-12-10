import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { auditLog, estabelecimento } from "@/db/schema";
import type { EstabelecimentoCnes } from "@/lib/integracoes/cnes/api";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

/** Atualiza (por CNES) nome e tipo dos estabelecimentos. Idempotente; não apaga nada. */
export async function sincronizarCnes(db: Db, ator: Ator, itens: EstabelecimentoCnes[]) {
  exigir(ator.perfil, "integracao:ver");
  let novos = 0;
  await db.transaction(async (tx) => {
    for (const e of itens) {
      const r = await tx.insert(estabelecimento).values(e)
        .onConflictDoUpdate({ target: estabelecimento.cnes, set: { nome: e.nome, tipo: e.tipo, atualizadoEm: new Date() } })
        .returning({ novo: sql<boolean>`(xmax = 0)` });
      if (r[0]?.novo) novos++;
    }
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "estabelecimento", entidadeId: ator.estabelecimentoId, acao: "ALTERACAO", depois: { origem: "CNES", total: itens.length, novos } });
  });
  return { total: itens.length, novos, atualizados: itens.length - novos };
}
