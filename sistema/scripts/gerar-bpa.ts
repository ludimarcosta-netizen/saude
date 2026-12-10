import "./env";
import { writeFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { acesso, usuario } from "../src/db/schema";
import { cabecalhoDoAmbiente, gerarBpaCompetencia, gerarBpaConsolidadoCompetencia } from "../src/server/faturamento";

async function main() {
  const [competencia, tipo, saida] = process.argv.slice(2);
  if (!competencia || !saida) throw new Error("uso: tsx scripts/gerar-bpa.ts AAAAMM I|C <arquivo de saída>");
  const [u] = await db.select().from(usuario).where(eq(usuario.login, "admin"));
  const [a] = await db.select().from(acesso).where(eq(acesso.usuarioId, u.id));
  const ator = { usuarioId: u.id, estabelecimentoId: a.estabelecimentoId, perfil: "ADMIN" as const };
  const r = await (tipo === "C" ? gerarBpaConsolidadoCompetencia : gerarBpaCompetencia)(db, ator, competencia, cabecalhoDoAmbiente());
  console.log(`linhas: ${r.linhas}; fora do arquivo: ${r.problemas.length}`);
  if (r.arquivo) { writeFileSync(saida, r.arquivo, "latin1"); console.log("gravado:", saida); }
}
main().finally(() => pool.end());
