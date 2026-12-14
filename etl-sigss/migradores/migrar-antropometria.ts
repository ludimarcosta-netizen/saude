// Importa peso/altura históricos do sistema antigo (JSONL de scripts/legado/extrair-antropometria.py) para a triagem.
// Paciente por CPF/CNS, unidade por CNES, profissional pelo CNS. Idempotente: a chave do SIGSS fica na observação.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-antropometria.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, triagem, usuario } from "../../sistema/src/db/schema";
import { like } from "drizzle-orm";

type L = { chave: number; data: string; peso: number | null; altura: number | null; em: string; cnes: string | null; cpf: string | null; cns: string | null; cnsProf: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnsProf = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, cns: usuario.cns }).from(usuario)) if (u.cns) porCnsProf.set(u.cns, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const jaTem = new Set<string>();
  for (const t of await db.select({ o: triagem.observacao }).from(triagem).where(like(triagem.observacao, "%[SIGSS antr %"))) { const m = t.o?.match(/\[SIGSS antr (\d+)\]/); if (m) jaTem.add(m[1]); }
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, semMedida: 0 };
  const lote: (typeof triagem.$inferInsert)[] = [];
  for (const l of linhas) {
    if (jaTem.has(String(l.chave))) { r.jaExistiam++; continue; }
    const peso = l.peso && l.peso > 0 && l.peso < 500 ? l.peso : null, alt = l.altura && l.altura < 3 ? l.altura * 100 : l.altura, altura = alt && alt > 20 && alt < 260 ? alt : null; // o SIGSS grava a altura em metros (1,70) ou em cm
    if (!peso && !altura) { r.semMedida++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns)); if (!cid) { r.semPaciente++; continue; }
    const pid = l.cnsProf ? porCnsProf.get(l.cnsProf) : undefined; if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined; if (!eid) { r.semUnidade++; continue; }
    const em = new Date(`${l.em.slice(0, 19)}-03:00`);
    lote.push({ cidadaoId: cid, profissionalId: pid, estabelecimentoId: eid, medidaEm: new Date(`${l.data}T12:00:00-03:00`), pesoKg: peso ? peso.toFixed(2) : null, alturaCm: altura ? altura.toFixed(1) : null, observacao: `[SIGSS antr ${l.chave}]`, criadoEm: em, atualizadoEm: em } as typeof triagem.$inferInsert);
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(triagem).values(lote.slice(i, i + 500));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
