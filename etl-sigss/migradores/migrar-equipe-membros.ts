/**
 * Importa os membros das equipes (extrair-equipe-membros.py). Equipe pelo INE, profissional pelo CNS (usuário com o mesmo CNS); sem equipe ou sem usuário é contado, não criado.
 * Microárea com 2 dígitos (zero à esquerda). Idempotente: já existe membro ativo da equipe com o mesmo profissional → pula.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-equipe-membros.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { equipe, equipeMembro, usuario } from "../../sistema/src/db/schema";

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-equipe-membros.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const eq_ = new Map((await db.select({ id: equipe.id, ine: equipe.ine }).from(equipe)).map((e) => [e.ine, e.id]));
  const us = new Map((await db.select({ id: usuario.id, cns: usuario.cns }).from(usuario)).filter((u) => u.cns).map((u) => [u.cns!, u.id]));
  const r = { arquivo: 0, novos: 0, jaExistiam: 0, semEquipe: 0, semUsuario: 0, semEntrada: 0 };
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { ine: string | null; cns: string | null; entrada: string | null; minima: boolean; microarea: string | null };
    r.arquivo++;
    const equipeId = x.ine ? eq_.get(x.ine) : undefined, usuarioId = x.cns ? us.get(x.cns) : undefined;
    if (!equipeId) { r.semEquipe++; continue; }
    if (!usuarioId) { r.semUsuario++; continue; }
    if (!x.entrada) { r.semEntrada++; continue; }
    const [ja] = await db.select({ id: equipeMembro.id }).from(equipeMembro).where(and(eq(equipeMembro.equipeId, equipeId), eq(equipeMembro.usuarioId, usuarioId), isNull(equipeMembro.saidaEm), isNull(equipeMembro.excluidoEm))).limit(1);
    if (ja) { r.jaExistiam++; continue; }
    r.novos++;
    const micro = x.microarea && /^\d{1,2}$/.test(x.microarea) ? x.microarea.padStart(2, "0") : null;
    if (aplicar) await db.insert(equipeMembro).values({ equipeId, usuarioId, microarea: micro, equipeMinima: x.minima, entradaEm: x.entrada.slice(0, 10) });
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
