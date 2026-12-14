// Importa as doses aplicadas no último ano (JSONL extraído do sistema antigo fora do repositório: tb_pni_lancamento_individual).
// Códigos de imunobiológico e estratégia são os do mapeamento RNDS que o próprio sistema antigo guardava
// (ppro_codigo_rnds / pest_codigo_rnds). NÃO envia nada à RNDS: só grava o histórico local.
// Idempotente por (cidadão, unidade, imunobiológico, dose, lote, data). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-vacinas.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, vacinacao } from "../../sistema/src/db/schema";

type V = { data: string; cpf: string | null; cns: string | null; cnes: string | null; imuno: number | null; dose: string | null; lote: string | null; val: string | null; estrat: number | null; turno?: number | null; repetida?: string | null; cid?: string | null };
const arquivo = process.argv[2], aplicar = process.argv.includes("--aplicar");
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as V);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const existentes = new Set((await db.select({ c: vacinacao.cidadaoId, e: vacinacao.estabelecimentoId, i: vacinacao.imunobiologico, d: vacinacao.dose, l: vacinacao.lote, a: vacinacao.aplicadaEm }).from(vacinacao)).map((x) => `${x.c}|${x.e}|${x.i}|${x.d}|${x.l}|${x.a}`));

  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semUnidade: 0, incompletos: 0 };
  const lote: (typeof vacinacao.$inferInsert)[] = [];
  for (const l of linhas) {
    if (!l.imuno || !l.dose || !l.lote) { r.incompletos++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    const chave = `${cid}|${eid}|${l.imuno}|${l.dose}|${l.lote}|${l.data}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    lote.push({ cidadaoId: cid, estabelecimentoId: eid, imunobiologico: String(l.imuno), dose: l.dose, lote: l.lote, aplicadaEm: l.data, validadeLote: l.val, estrategia: l.estrat ? String(l.estrat) : null, turno: l.turno && l.turno >= 1 && l.turno <= 3 ? l.turno : null, doseRepetida: l.repetida === "S", cid10Indicacao: l.cid ? l.cid.replace(/[.\s]/g, "").toUpperCase().slice(0, 7) : null });
    r.importados++;
  }
  if (aplicar) for (let i = 0; i < lote.length; i += 1000) await db.insert(vacinacao).values(lote.slice(i, i + 1000));
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
