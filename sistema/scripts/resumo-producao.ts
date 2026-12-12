// Resumo do que o BPA levaria por unidade em uma competência de apresentação, e os motivos de problema. Não grava nada.
// Uso: DATABASE_URL=<banco> npx tsx scripts/resumo-producao.ts AAAAMM
import "./env";
import { db, pool } from "../src/db/client";
import { estabelecimento } from "../src/db/schema";
import { resumirProducao } from "../src/server/faturamento";

async function main() {
  const competencia = process.argv[2];
  if (!/^\d{6}$/.test(competencia ?? "")) throw new Error("uso: tsx scripts/resumo-producao.ts AAAAMM");
  for (const e of await db.select().from(estabelecimento).orderBy(estabelecimento.cnes)) {
    const r = await resumirProducao(db, { usuarioId: "", estabelecimentoId: e.id, perfil: "ADMIN" }, competencia);
    if (r.resumo.total === 0) continue;
    const motivos = new Map<string, number>();
    for (const p of r.problemas) motivos.set(p.motivo.replace(/\d+/g, "N"), (motivos.get(p.motivo.replace(/\d+/g, "N")) ?? 0) + 1);
    console.log(`${e.cnes} ${e.nome}: total ${r.resumo.total} | BPA-C ${r.resumo.bpaC} un. (${r.linhasC} linhas) | BPA-I ${r.resumo.bpaI} un. (${r.linhasI} linhas) | fora: APS ${r.resumo.fora.APS}, outro instrumento ${r.resumo.fora.OUTRO}, local ${r.resumo.fora.LOCAL} | problemas ${r.problemas.length}`);
    for (const [m, n] of [...motivos].sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(`    ${n}× ${m}`);
  }
}
main().finally(() => pool.end());
