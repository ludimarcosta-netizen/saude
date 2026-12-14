/**
 * Importa faixas etárias, regras vacinais e incompatibilidades (extrair-pni-regras.py). Exige os catálogos já importados (migrar-pni-catalogos.ts): regra de imunobiológico, dose ou estratégia
 * fora do catálogo é contada, não importada. Idempotente: as faixas pelo id do SIGSS; regras e incompatibilidades só entram se a tabela estiver vazia (recarregar = esvaziar antes de propósito).
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-pni-regras.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { pniDose, pniEstrategia, pniFaixaEtaria, pniImunobiologico, pniIncompatibilidade, pniRegra } from "../../sistema/src/db/schema";

type L = { t: string; id?: number; desc?: string; ia?: number; im?: number; id2?: number; fa?: number; fm?: number; fd?: number; imuno?: string; dose?: string; faixa?: number | null; estrategia?: string | null; tipo?: string; dias?: number | null; prox?: string | null; min?: number | null; outro?: string };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-pni-regras.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const linhas = readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{")).map((x) => JSON.parse(x) as L);
  const imunos = new Set((await db.select({ c: pniImunobiologico.codigo }).from(pniImunobiologico)).map((x) => x.c));
  const doses = new Set((await db.select({ c: pniDose.codigo }).from(pniDose)).map((x) => x.c));
  const estrategias = new Set((await db.select({ c: pniEstrategia.codigo }).from(pniEstrategia)).map((x) => x.c));
  const faixas = linhas.filter((l) => l.t === "faixa" && l.id !== undefined).map((l) => ({ id: l.id!, descricao: (l.desc ?? "").slice(0, 80), iniAnos: l.ia ?? 0, iniMeses: l.im ?? 0, iniDias: l.id2 ?? 0, fimAnos: l.fa ?? 999, fimMeses: l.fm ?? 12, fimDias: l.fd ?? 30 }));
  const idFaixas = new Set(faixas.map((f) => f.id));
  const r = { faixas: faixas.length, regras: 0, regrasForaDoCatalogo: 0, incompatibilidades: 0, incompatibilidadesForaDoCatalogo: 0, regrasJaExistiam: false };
  const regras: (typeof pniRegra.$inferInsert)[] = [];
  for (const l of linhas.filter((x) => x.t === "regra")) {
    if (!imunos.has(l.imuno ?? "") || !doses.has(l.dose ?? "") || (l.estrategia && !estrategias.has(l.estrategia)) || (l.prox && !doses.has(l.prox))) { r.regrasForaDoCatalogo++; continue; }
    regras.push({ imunobiologico: l.imuno!, dose: l.dose!, faixaId: l.faixa && idFaixas.has(l.faixa) ? l.faixa : null, estrategia: l.estrategia || null, tipo: l.tipo ?? "E", diasAprazamento: l.dias ?? null, doseAprazamento: l.prox || null, minDiasDoseAnterior: l.min ?? null });
  }
  const par = new Set<string>(), inc: (typeof pniIncompatibilidade.$inferInsert)[] = [];
  for (const l of linhas.filter((x) => x.t === "incomp")) {
    if (!imunos.has(l.imuno ?? "") || !imunos.has(l.outro ?? "")) { r.incompatibilidadesForaDoCatalogo++; continue; }
    const k = `${l.imuno}|${l.outro}`; if (par.has(k)) continue; par.add(k);
    inc.push({ imunobiologico: l.imuno!, incompativel: l.outro!, minDias: l.min ?? 0 });
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(pniRegra);
  r.regrasJaExistiam = n > 0; r.regras = regras.length; r.incompatibilidades = inc.length;
  if (aplicar) {
    if (faixas.length) await db.insert(pniFaixaEtaria).values(faixas).onConflictDoNothing();
    if (!r.regrasJaExistiam) for (let i = 0; i < regras.length; i += 500) await db.insert(pniRegra).values(regras.slice(i, i + 500));
    if (inc.length) await db.insert(pniIncompatibilidade).values(inc).onConflictDoNothing();
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
