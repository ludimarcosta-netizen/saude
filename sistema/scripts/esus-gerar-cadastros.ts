// Gera um lote .esus (ZIP) de Cadastro Individual ou Domiciliar da unidade (CNES) para importar no PEC.
// Uso: DATABASE_URL=<banco> ESUS_IBGE=.. ESUS_CNPJ=.. ESUS_RAZAO_SOCIAL=.. npx tsx scripts/esus-gerar-cadastros.ts <individual|domiciliar> <login-profissional> <cnes> <saida.zip> [limite]
// Domiciliar exige ESUS_TIPO_LOGRADOURO_DNE e ESUS_TIPO_IMOVEL (valores de teste; o sistema não coleta). O limite reduz o lote às N primeiras fichas.
import { writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { unzipSync, zipSync } from "fflate";
import { db, pool } from "../src/db/client";
import { acesso, estabelecimento } from "../src/db/schema";
import { instalacaoDoAmbiente } from "../src/lib/integracoes/esus/instalacao";
import { gerarLoteCadastroDomiciliar, gerarLoteCadastroIndividual } from "../src/server/esus";

const [tipo, login, cnes, saida, limite] = process.argv.slice(2);
if (!["individual", "domiciliar"].includes(tipo ?? "") || !login || !cnes || !saida) throw new Error("Uso: esus-gerar-cadastros.ts <individual|domiciliar> <login> <cnes> <saida.zip> [limite]");
async function main() {
  const [ac] = await db.select({ usuarioId: acesso.usuarioId, estabelecimentoId: acesso.estabelecimentoId }).from(acesso).innerJoin(estabelecimento, eq(estabelecimento.id, acesso.estabelecimentoId)).where(eq(estabelecimento.cnes, cnes)).limit(1);
  if (!ac) throw new Error(`Nenhum vínculo para o CNES ${cnes}`);
  const { ibge, instalacao } = instalacaoDoAmbiente();
  const ator = { usuarioId: ac.usuarioId, estabelecimentoId: ac.estabelecimentoId, perfil: "ADMIN" as const };
  const r = await (tipo === "individual" ? gerarLoteCadastroIndividual : gerarLoteCadastroDomiciliar)(db, ator, { profissionalLogin: login, ibge, instalacao });
  if (r.arquivo) {
    let bytes = r.arquivo;
    if (limite) bytes = zipSync(Object.fromEntries(Object.entries(unzipSync(r.arquivo)).slice(0, Number(limite))));
    writeFileSync(saida, bytes);
  }
  const motivos = r.pendencias.reduce<Record<string, number>>((m, x) => { const k = x.replace(/^(Cidadão|Domicílio) [0-9a-f]+: /, ""); m[k] = (m[k] ?? 0) + 1; return m; }, {});
  console.log(JSON.stringify({ fichas: r.fichas, pendencias: r.pendencias.length, motivos: Object.entries(motivos).sort((a, b) => b[1] - a[1]).slice(0, 6) }));
}
main().finally(() => pool.end());
