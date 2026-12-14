/**
 * Importa os catálogos CID-10 e CIAP-2 (extrair-cid-ciap.py). Idempotente: o código é a chave; o que já existe não é alterado.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-cid-ciap.ts <catalogos.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { ciap2, cid10 } from "../../sistema/src/db/schema";

type Linha = { tipo: "cid"; codigo: string; descricao: string } | { tipo: "ciap"; codigo: string; titulo: string; componente: string | null; cid: string | null };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-cid-ciap.ts <catalogos.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const itens = readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Linha);
  const jaCid = new Set((await db.select({ c: cid10.codigo }).from(cid10)).map((x) => x.c)), jaCiap = new Set((await db.select({ c: ciap2.codigo }).from(ciap2)).map((x) => x.c));
  const novosCid: { codigo: string; descricao: string }[] = [], novosCiap: { codigo: string; titulo: string; componente: string | null; cid: string | null }[] = [];
  const r = { cidNovos: 0, ciapNovos: 0, jaExistiam: 0, invalidos: 0 };
  for (const x of itens) {
    if (x.tipo === "cid") {
      const codigo = x.codigo.replace(/\./g, "").toUpperCase();
      if (!/^[A-Z]\d{2}\d?$/.test(codigo)) { r.invalidos++; continue; }
      if (jaCid.has(codigo)) { r.jaExistiam++; continue; }
      jaCid.add(codigo); novosCid.push({ codigo, descricao: x.descricao.slice(0, 300) });
    } else {
      const codigo = x.codigo.toUpperCase();
      if (!/^[A-Z]?\d{2}$/.test(codigo)) { r.invalidos++; continue; } // CIAP-2: letra do capítulo + 2 dígitos; os códigos de procedimento são só 2 dígitos (30 a 69)
      if (jaCiap.has(codigo)) { r.jaExistiam++; continue; }
      jaCiap.add(codigo); novosCiap.push({ codigo, titulo: x.titulo.slice(0, 300), componente: x.componente, cid: x.cid?.slice(0, 40) ?? null });
    }
  }
  r.cidNovos = novosCid.length; r.ciapNovos = novosCiap.length;
  if (aplicar) {
    for (let i = 0; i < novosCid.length; i += 500) await db.insert(cid10).values(novosCid.slice(i, i + 500)).onConflictDoNothing();
    for (let i = 0; i < novosCiap.length; i += 500) await db.insert(ciap2).values(novosCiap.slice(i, i + 500)).onConflictDoNothing();
  }
  console.log(JSON.stringify({ aplicar, arquivo: itens.length, ...r }));
}
main().finally(() => pool.end());
