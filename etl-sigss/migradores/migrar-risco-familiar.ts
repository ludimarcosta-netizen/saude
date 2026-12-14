// Importa o histórico de risco familiar do SIGSS (JSONL de scripts/legado/extrair-risco-familiar.py, fora do repositório).
// Acha a família nova por um dos membros (CPF/CNS) em família ativa; guarda o escore e a classe como estavam no SIGSS (histórico fiel).
// Idempotente por (família, data, escore). Registrado pelo usuário "admin" (o SIGSS não guarda quem preencheu).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-risco-familiar.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { riscoFamiliar } from "../../sistema/src/db/schema";
import { calcularRiscoFamiliar } from "../../sistema/src/server/risco-familiar";

type L = { chave: number; data: string; acamado: number | null; defFis: number | null; defMen: number | null; saneamento: string | null; desnutricao: number | null; quimico: number | null; desempregado: number | null; analfabeto: number | null; menor6m: number | null; maior70: number | null; has: number | null; dm: number | null; comodo: number | null; escore: number | null; risco: string | null; membros: { cpf: string | null; cns: string | null }[] | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const n = (v: number | null) => Math.max(0, Math.min(99, v ?? 0));

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const admin = (await db.execute(sql`select id from usuario where login = 'admin'`)).rows[0] as { id: string } | undefined;
  if (!admin) throw new Error("Usuário admin não encontrado");
  const mapa = new Map<string, string>(); // cpf/cns -> família ativa
  for (const x of (await db.execute(sql`select c.cpf, c.cns, m.familia_id from familia_membro m join cidadao c on c.id = m.cidadao_id join familia f on f.id = m.familia_id where f.ativa`)).rows as { cpf: string | null; cns: string | null; familia_id: string }[]) { if (x.cpf) mapa.set(`c${x.cpf}`, x.familia_id); if (x.cns) mapa.set(`s${x.cns}`, x.familia_id); }
  const jaTem = new Set((await db.execute(sql`select familia_id || data::text || escore::text as k from risco_familiar`)).rows.map((x) => (x as { k: string }).k));
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semFamilia: 0, semEscore: 0 };
  const lote: (typeof riscoFamiliar.$inferInsert)[] = [];
  for (const l of linhas) {
    const fam = (l.membros ?? []).map((m) => (m.cpf && mapa.get(`c${m.cpf}`)) || (m.cns && mapa.get(`s${m.cns}`))).find(Boolean) as string | undefined;
    if (!fam) { r.semFamilia++; continue; }
    const f = { acamados: n(l.acamado), deficientesFisicos: n(l.defFis), deficientesMentais: n(l.defMen), desnutricao: n(l.desnutricao), dependentesQuimicos: n(l.quimico), desempregados: n(l.desempregado), analfabetos: n(l.analfabeto), menoresSeisMeses: n(l.menor6m), maioresSetentaAnos: n(l.maior70), hipertensos: n(l.has), diabeticos: n(l.dm), baixaCondicaoSaneamento: l.saneamento === "t", moradoresPorComodo: n(l.comodo) };
    const calc = calcularRiscoFamiliar(f);
    const escore = l.escore ?? calc.escore;
    const risco = l.risco && /^R[123]\b/.test(l.risco) ? l.risco.slice(0, 2) : calc.risco;
    if (l.escore == null && !l.risco) { r.semEscore++; }
    const k = `${fam}${l.data.slice(0, 10)}${escore}`;
    if (jaTem.has(k)) { r.jaExistiam++; continue; }
    jaTem.add(k);
    lote.push({ familiaId: fam, data: l.data.slice(0, 10), ...f, escore, risco, registradoPorId: admin.id } as typeof riscoFamiliar.$inferInsert);
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(riscoFamiliar).values(lote.slice(i, i + 500));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
