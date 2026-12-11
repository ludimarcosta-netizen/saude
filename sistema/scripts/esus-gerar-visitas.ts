// Gera um lote .esus (ZIP) de Visita Domiciliar da unidade (CNES) no período, para importar no PEC.
// Uso: DATABASE_URL=<banco> ESUS_IBGE=.. ESUS_CNPJ=.. ESUS_RAZAO_SOCIAL=.. ESUS_MICROAREA_PADRAO=.. ESUS_TIPO_IMOVEL=.. npx tsx scripts/esus-gerar-visitas.ts <cnes> <AAAA-MM-DD> <AAAA-MM-DD> <saida.zip> [limite]
import { writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { unzipSync, zipSync } from "fflate";
import { db, pool } from "../src/db/client";
import { acesso, estabelecimento } from "../src/db/schema";
import { instalacaoDoAmbiente } from "../src/lib/integracoes/esus/instalacao";
import { gerarLoteVisitaDomiciliar } from "../src/server/esus";

const [cnes, de, ate, saida, limite] = process.argv.slice(2);
if (!cnes || !de || !ate || !saida) throw new Error("Uso: esus-gerar-visitas.ts <cnes> <de> <ate> <saida.zip> [limite]");
async function main() {
  const [ac] = await db.select({ usuarioId: acesso.usuarioId, estabelecimentoId: acesso.estabelecimentoId }).from(acesso).innerJoin(estabelecimento, eq(estabelecimento.id, acesso.estabelecimentoId)).where(eq(estabelecimento.cnes, cnes)).limit(1);
  if (!ac) throw new Error(`Nenhum vínculo para o CNES ${cnes}`);
  const { ibge, instalacao } = instalacaoDoAmbiente();
  const r = await gerarLoteVisitaDomiciliar(db, { usuarioId: ac.usuarioId, estabelecimentoId: ac.estabelecimentoId, perfil: "ADMIN" }, { de, ate, ibge, instalacao });
  if (r.arquivo) writeFileSync(saida, limite ? zipSync(Object.fromEntries(Object.entries(unzipSync(r.arquivo)).slice(0, Number(limite)))) : r.arquivo);
  const m = r.pendencias.reduce<Record<string, number>>((a, x) => { const k = x.replace(/^Visita [0-9a-f]+: /, ""); a[k] = (a[k] ?? 0) + 1; return a; }, {});
  console.log(JSON.stringify({ fichas: r.fichas, pendencias: r.pendencias.length, motivos: Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6) }));
}
main().finally(() => pool.end());
