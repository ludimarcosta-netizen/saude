/**
 * Importa o catálogo de etnias (extrair-etnias.py). Idempotente: o código é a chave; o que já existe não é alterado.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-etnias.ts <etnias.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { etnia } from "../../sistema/src/db/schema";

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-etnias.ts <etnias.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const itens = readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as { codigo: string; nome: string });
  const existentes = new Set((await db.select({ c: etnia.codigo }).from(etnia)).map((x) => x.c));
  const vistos = new Set<string>(), novos: { codigo: string; nome: string }[] = [];
  let invalidos = 0, repetidos = 0;
  for (const x of itens) {
    const codigo = x.codigo.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(codigo)) { invalidos++; continue; }
    if (existentes.has(codigo) || vistos.has(codigo)) { repetidos++; continue; }
    vistos.add(codigo); novos.push({ codigo, nome: x.nome.trim().slice(0, 120) });
  }
  if (aplicar) for (let i = 0; i < novos.length; i += 200) await db.insert(etnia).values(novos.slice(i, i + 200)).onConflictDoNothing();
  console.log(JSON.stringify({ aplicar, arquivo: itens.length, novos: novos.length, jaExistiam: repetidos, codigoInvalido: invalidos }));
}
main().finally(() => pool.end());
