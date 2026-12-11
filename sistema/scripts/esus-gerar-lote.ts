// Gera o lote .esus (ZIP) de atendimentos individuais finalizados no período, para importar no PEC.
// Uso: DATABASE_URL=<banco> ESUS_IBGE=.. ESUS_CNPJ=.. ESUS_RAZAO_SOCIAL=.. npx tsx scripts/esus-gerar-lote.ts <AAAA-MM-DD> <AAAA-MM-DD> <saida.zip>
import { writeFileSync } from "node:fs";
import { db, pool } from "../src/db/client";
import { acesso } from "../src/db/schema";
import { gerarLoteAtendimentoIndividual } from "../src/server/esus";
import { instalacaoDoAmbiente } from "../src/lib/integracoes/esus/instalacao";

const [de, ate, saida] = process.argv.slice(2);
if (!de || !ate || !saida) throw new Error("Uso: esus-gerar-lote.ts <de> <ate> <saida.zip>");
async function main() {
  const [ac] = await db.select().from(acesso).limit(1); // qualquer vínculo: o ator é ADMIN só para esta geração local
  const { ibge, instalacao } = instalacaoDoAmbiente();
  const r = await gerarLoteAtendimentoIndividual(db, { usuarioId: ac.usuarioId, estabelecimentoId: ac.estabelecimentoId, perfil: "ADMIN" }, { de: new Date(`${de}T00:00:00-03:00`), ate: new Date(`${ate}T23:59:59-03:00`), ibge, instalacao });
  if (r.arquivo) writeFileSync(saida, r.arquivo);
  console.log(JSON.stringify({ fichas: r.fichas, pendencias: r.pendencias.length, amostraPendencias: r.pendencias.slice(0, 3), arquivo: r.arquivo ? saida : null }));
}
main().finally(() => pool.end());
