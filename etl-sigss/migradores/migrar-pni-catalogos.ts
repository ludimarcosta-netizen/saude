/**
 * Importa os catálogos da vacinação (extrair-pni-catalogos.py): imunobiológicos, doses, estratégias, grupos, locais, vias, fabricantes e lotes. O código é a chave de cada catálogo (o primeiro
 * do arquivo vale quando se repete); lote sem imunobiológico no catálogo é contado; fabricante inexistente fica nulo no lote. Idempotente (não altera o que já existe).
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-pni-catalogos.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { pniDose, pniEstrategia, pniGrupoAtendimento, pniImunobiologico, pniLocalAplicacao, pniLote, pniProdutor, pniViaAdministracao } from "../../sistema/src/db/schema";

type L = { t: string; codigo?: string; nome?: string; sigla?: string | null; gestante?: boolean; imuno?: string; lote?: string; validade?: string | null; produtor?: string | null; ativo?: boolean };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-pni-catalogos.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const linhas = readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{")).map((x) => JSON.parse(x) as L);
  const simples = <T extends { codigo: string }>(t: string, mk: (l: L) => Omit<T, "codigo">) => {
    const m = new Map<string, T>();
    for (const l of linhas.filter((x) => x.t === t)) { const c = (l.codigo ?? "").trim().slice(0, 20); if (c && !m.has(c)) m.set(c, { codigo: c, ...mk(l) } as T); }
    return [...m.values()];
  };
  const nome = (l: L) => (l.nome ?? "").trim().slice(0, 200);
  const imunos = simples<typeof pniImunobiologico.$inferInsert>("imuno", (l) => ({ nome: nome(l), sigla: l.sigla?.trim() || null, aplicavelGestante: !!l.gestante }));
  const doses = simples<typeof pniDose.$inferInsert>("dose", (l) => ({ descricao: nome(l) }));
  const estrategias = simples<typeof pniEstrategia.$inferInsert>("estrategia", (l) => ({ nome: nome(l) }));
  const grupos = simples<typeof pniGrupoAtendimento.$inferInsert>("grupo", (l) => ({ nome: nome(l) }));
  const locais = simples<typeof pniLocalAplicacao.$inferInsert>("local", (l) => ({ nome: nome(l) }));
  const vias = simples<typeof pniViaAdministracao.$inferInsert>("via", (l) => ({ nome: nome(l) }));
  const produtores = simples<typeof pniProdutor.$inferInsert>("produtor", (l) => ({ nome: nome(l) }));
  const codImuno = new Set(imunos.map((i) => i.codigo)), codProdutor = new Set(produtores.map((p) => p.codigo));
  const r = { imunobiologicos: imunos.length, doses: doses.length, estrategias: estrategias.length, grupos: grupos.length, locais: locais.length, vias: vias.length, fabricantes: produtores.length, lotes: 0, lotesSemImunobiologico: 0, lotesRepetidos: 0 };
  const vistos = new Set<string>(), lotes: (typeof pniLote.$inferInsert)[] = [];
  for (const l of linhas.filter((x) => x.t === "lote")) {
    const imuno = (l.imuno ?? "").trim(), lote = (l.lote ?? "").trim().slice(0, 40);
    if (!codImuno.has(imuno) || !lote) { r.lotesSemImunobiologico++; continue; }
    const validade = l.validade ? l.validade.slice(0, 10) : null, chave = `${imuno}|${lote}|${validade ?? ""}`;
    if (vistos.has(chave)) { r.lotesRepetidos++; continue; }
    vistos.add(chave);
    lotes.push({ imunobiologico: imuno, lote, validade, produtorCodigo: l.produtor && codProdutor.has(l.produtor) ? l.produtor : null, ativo: l.ativo !== false });
  }
  r.lotes = lotes.length;
  if (aplicar) {
    const ins = async <T extends object>(tabela: Parameters<typeof db.insert>[0], itens: T[]) => { for (let i = 0; i < itens.length; i += 500) await db.insert(tabela).values(itens.slice(i, i + 500) as never).onConflictDoNothing(); };
    await ins(pniImunobiologico, imunos); await ins(pniDose, doses); await ins(pniEstrategia, estrategias); await ins(pniGrupoAtendimento, grupos);
    await ins(pniLocalAplicacao, locais); await ins(pniViaAdministracao, vias); await ins(pniProdutor, produtores); await ins(pniLote, lotes);
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(pniLote);
  console.log(JSON.stringify({ aplicar, ...r, lotesNaBase: n }));
}
main().finally(() => pool.end());
