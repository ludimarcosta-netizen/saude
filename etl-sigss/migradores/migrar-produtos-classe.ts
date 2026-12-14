/**
 * Preenche classe e concentração dos produtos já existentes a partir do cadastro do SIGSS (extrair-produtos-classe.py). Casa pelo nome normalizado (sem acento, caixa ou pontuação);
 * nome ambíguo no SIGSS (mais de uma classe ou concentração) não é aplicado. Não cria produto e não sobrescreve valor já preenchido. Idempotente.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-produtos-classe.ts <produtos-classe.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { produto, produtoClasse } from "../../sistema/src/db/schema";

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-produtos-classe.ts <produtos-classe.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const ant = new Map<string, { classes: Set<string>; conc: Set<string> }>();
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { nome: string; concentracao: string | null; classe: string | null };
    const k = norm(x.nome); if (!k) continue;
    const e = ant.get(k) ?? { classes: new Set<string>(), conc: new Set<string>() };
    if (x.classe) e.classes.add(x.classe);
    if (x.concentracao) e.conc.add(x.concentracao.slice(0, 60));
    ant.set(k, e);
  }
  const classes = new Set((await db.select({ c: produtoClasse.codigo }).from(produtoClasse)).map((c) => c.c));
  const r = { produtos: 0, semCorrespondencia: 0, ambiguos: 0, classeAplicada: 0, concentracaoAplicada: 0 };
  for (const p of await db.select().from(produto)) {
    r.produtos++;
    const e = ant.get(norm(p.nome));
    if (!e) { r.semCorrespondencia++; continue; }
    const set: { classeCodigo?: string; concentracao?: string } = {};
    if (!p.classeCodigo && e.classes.size === 1) { const c = [...e.classes][0]; if (classes.has(c)) set.classeCodigo = c; } else if (e.classes.size > 1) r.ambiguos++;
    if (!p.concentracao && e.conc.size === 1) set.concentracao = [...e.conc][0];
    if (set.classeCodigo) r.classeAplicada++;
    if (set.concentracao) r.concentracaoAplicada++;
    if (aplicar && Object.keys(set).length) await db.update(produto).set({ ...set, atualizadoEm: new Date() }).where(eq(produto.id, p.id));
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
