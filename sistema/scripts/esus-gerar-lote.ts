// Gera o lote .esus (ZIP) de atendimentos individuais finalizados no período, para importar no PEC.
// Uso: DATABASE_URL=<banco> ESUS_IBGE=.. ESUS_CNPJ=.. ESUS_RAZAO_SOCIAL=.. npx tsx scripts/esus-gerar-lote.ts <AAAA-MM-DD> <AAAA-MM-DD> <saida.zip> [cnes]
import { writeFileSync } from "node:fs";
import { db, pool } from "../src/db/client";
import { eq } from "drizzle-orm";
import { acesso, estabelecimento } from "../src/db/schema";
import { gerarLoteAtendimentoIndividual } from "../src/server/esus";
import { instalacaoDoAmbiente } from "../src/lib/integracoes/esus/instalacao";

const [de, ate, saida, cnes] = process.argv.slice(2);
if (!de || !ate || !saida) throw new Error("Uso: esus-gerar-lote.ts <de> <ate> <saida.zip>");
async function main() {
  // com CNES: gera para essa unidade; sem: qualquer vínculo (o ator é ADMIN só para esta geração local)
  const [ac] = cnes
    ? await db.select({ usuarioId: acesso.usuarioId, estabelecimentoId: acesso.estabelecimentoId }).from(acesso).innerJoin(estabelecimento, eq(estabelecimento.id, acesso.estabelecimentoId)).where(eq(estabelecimento.cnes, cnes)).limit(1)
    : await db.select().from(acesso).limit(1);
  if (!ac) throw new Error(`Nenhum vínculo para o CNES ${cnes}`);
  const { ibge, instalacao } = instalacaoDoAmbiente();
  const r = await gerarLoteAtendimentoIndividual(db, { usuarioId: ac.usuarioId, estabelecimentoId: ac.estabelecimentoId, perfil: "ADMIN" }, { de: new Date(`${de}T00:00:00-03:00`), ate: new Date(`${ate}T23:59:59-03:00`), ibge, instalacao });
  if (r.arquivo) writeFileSync(saida, r.arquivo);
  console.log(JSON.stringify({ fichas: r.fichas, pendencias: r.pendencias.length, motivos: Object.entries(r.pendencias.reduce<Record<string, number>>((m, x) => { const k = x.replace(/^Atendimento [0-9a-f]+: /, ""); m[k] = (m[k] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6), arquivo: r.arquivo ? saida : null }));
}
main().finally(() => pool.end());
