/**
 * Aplica o aprazamento (data da próxima dose) do SIGSS às vacinações já importadas (extrair-aprazamentos.py). Casa por paciente (CPF ou CNS), unidade (CNES), imunobiológico, lote e data
 * da aplicação; só atualiza quando há exatamente uma dose correspondente e ela ainda não tem aprazamento. Ambíguo, sem correspondência e já preenchido são contados. Idempotente.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-aprazamentos.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, vacinacao } from "../../sistema/src/db/schema";

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-aprazamentos.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const r = { arquivo: 0, aplicados: 0, jaTinham: 0, semPaciente: 0, semUnidade: 0, semDose: 0, ambiguos: 0 };
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { data: string; cpf: string | null; cns: string | null; cnes: string | null; imuno: number | null; lote: string | null; aprazamento: string };
    r.arquivo++;
    const cid = (x.cpf && porCpf.get(x.cpf)) || (x.cns && porCns.get(x.cns));
    if (!cid) { r.semPaciente++; continue; }
    const est = x.cnes ? porCnes.get(x.cnes) : undefined;
    if (!est) { r.semUnidade++; continue; }
    if (!x.imuno || !x.lote) { r.semDose++; continue; }
    const doses = await db.select({ id: vacinacao.id, prox: vacinacao.proximaDose }).from(vacinacao).where(and(eq(vacinacao.cidadaoId, cid), eq(vacinacao.estabelecimentoId, est), eq(vacinacao.imunobiologico, String(x.imuno)), eq(vacinacao.lote, x.lote), eq(vacinacao.aplicadaEm, x.data)));
    if (doses.length === 0) { r.semDose++; continue; }
    if (doses.length > 1) { r.ambiguos++; continue; }
    if (doses[0].prox) { r.jaTinham++; continue; }
    r.aplicados++;
    if (aplicar) await db.update(vacinacao).set({ proximaDose: x.aprazamento.slice(0, 10) }).where(eq(vacinacao.id, doses[0].id));
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
