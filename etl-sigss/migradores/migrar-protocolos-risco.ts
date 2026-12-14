/**
 * Importa os protocolos de classificação de risco (extrair-protocolos-risco.py). Idempotente: o código é a chave; o que já existe não é alterado.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-protocolos-risco.ts <protocolos.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { protocoloRisco } from "../../sistema/src/db/schema";

type Linha = { codigo: string; nome: string; vermelho: string; laranja: string; amarelo: string; verde: string; azul: string; sinaisAlerta: string | null };
/** Discriminadores vêm separados por '#'; some espaço de sobra e item vazio. */
export const dividir = (t: string) => t.split("#").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-protocolos-risco.ts <protocolos.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const itens = readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Linha);
  const ja = new Set((await db.select({ c: protocoloRisco.codigo }).from(protocoloRisco)).map((x) => x.c));
  const novos = itens.filter((x) => /^\d{2}$/.test(x.codigo) && !ja.has(x.codigo)).map((x) => ({ codigo: x.codigo, nome: x.nome.slice(0, 120), vermelho: dividir(x.vermelho), laranja: dividir(x.laranja), amarelo: dividir(x.amarelo), verde: dividir(x.verde), azul: dividir(x.azul), sinaisAlerta: x.sinaisAlerta }));
  if (aplicar && novos.length) await db.insert(protocoloRisco).values(novos).onConflictDoNothing();
  console.log(JSON.stringify({ aplicar, arquivo: itens.length, novos: novos.length, jaExistiam: itens.length - novos.length }));
}
if (process.argv[1]?.includes("migrar-protocolos-risco")) main().finally(() => pool.end());
