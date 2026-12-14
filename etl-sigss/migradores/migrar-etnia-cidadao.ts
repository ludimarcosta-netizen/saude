/**
 * Aplica a etnia indígena do SIGSS ao cadastro do cidadão (extrair-etnia-cidadao.py). Casa por CPF ou CNS; só aplica se a raça/cor for indígena (5) e a etnia existir no catálogo
 * (a regra do cadastro); os demais são contados, não alterados. Não sobrescreve etnia já preenchida. Idempotente.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-etnia-cidadao.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull, or } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, etnia } from "../../sistema/src/db/schema";

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-etnia-cidadao.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const catalogo = new Set((await db.select({ c: etnia.codigo }).from(etnia)).map((e) => e.c));
  const r = { arquivo: 0, aplicadas: 0, jaTinham: 0, semCidadao: 0, racaNaoIndigena: 0, etniaFora: 0 };
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { cpf: string | null; cns: string | null; etnia: string };
    r.arquivo++;
    const cond = [x.cpf ? eq(cidadao.cpf, x.cpf) : undefined, x.cns ? eq(cidadao.cns, x.cns) : undefined].filter(Boolean);
    const [c] = cond.length ? await db.select().from(cidadao).where(and(or(...cond), isNull(cidadao.excluidoEm))).limit(1) : [];
    if (!c) { r.semCidadao++; continue; }
    if (c.etnia) { r.jaTinham++; continue; }
    if (c.racaCor !== 5) { r.racaNaoIndigena++; continue; }
    if (!catalogo.has(x.etnia)) { r.etniaFora++; continue; }
    r.aplicadas++;
    if (aplicar) await db.update(cidadao).set({ etnia: x.etnia, atualizadoEm: new Date() }).where(eq(cidadao.id, c.id));
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
