/**
 * Importa as classes de produto (extrair-classes-produto.py). Idempotente: o código é a chave; o que já existe não é alterado.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-classes-produto.ts <classes.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { produtoClasse } from "../../sistema/src/db/schema";

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-classes-produto.ts <classes.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const itens = readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as { codigo: string; nome: string; medicamento: boolean });
  const ja = new Set((await db.select({ c: produtoClasse.codigo }).from(produtoClasse)).map((x) => x.c));
  const vistos = new Set<string>(), novos: { codigo: string; nome: string; medicamento: boolean }[] = [];
  for (const x of itens) { const codigo = x.codigo.trim().slice(0, 20); if (!codigo || ja.has(codigo) || vistos.has(codigo)) continue; vistos.add(codigo); novos.push({ codigo, nome: x.nome.trim().slice(0, 120), medicamento: !!x.medicamento }); }
  if (aplicar && novos.length) await db.insert(produtoClasse).values(novos).onConflictDoNothing();
  console.log(JSON.stringify({ aplicar, arquivo: itens.length, novos: novos.length, jaExistiam: itens.length - novos.length }));
}
main().finally(() => pool.end());
