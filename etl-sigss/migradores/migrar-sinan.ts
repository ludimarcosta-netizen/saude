// Importa as notificações de agravo do SIGSS (tb_sinan; JSONL de scripts/legado/extrair-sinan.py) para `notificacao`.
// Paciente por CPF/CNS e unidade por CNES. O SIGSS não guarda quem notificou: registrado pelo usuário "admin". Prazo SEMANAL (o SIGSS não guarda).
// Classificação: conclusão 1 = CONFIRMADO, 2 = DESCARTADO, vazio = SUSPEITO. Idempotente: a chave fica na observação.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-sinan.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { like, sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, notificacao } from "../../sistema/src/db/schema";

type L = { chave: string; numero: string | null; notif: string; sintomas: string | null; cid: string | null; conclusao: number | null; encerrado: string | null; cnes: string | null; cpf: string | null; cns: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const admin = (await db.execute(sql`select id from usuario where login = 'admin'`)).rows[0] as { id: string } | undefined;
  if (!admin) throw new Error("Usuário admin não encontrado");
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const jaTem = new Set<string>(), chaveDup = new Set<string>();
  for (const n of await db.select({ o: notificacao.observacao, c: notificacao.cidadaoId, d: notificacao.cid10, dt: notificacao.dataNotificacao }).from(notificacao).where(like(notificacao.observacao, "%[SIGSS sinan %"))) { const m = n.o.match(/\[SIGSS sinan ([\d-]+)\]/); if (m) jaTem.add(m[1]); }
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semUnidade: 0, semCid: 0, duplicadas: 0 };
  const lote: (typeof notificacao.$inferInsert)[] = [];
  for (const l of linhas) {
    if (jaTem.has(l.chave)) { r.jaExistiam++; continue; }
    const cid10 = l.cid?.replace(/[^A-Za-z0-9]/g, "").toUpperCase(); if (!cid10) { r.semCid++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns)); if (!cid) { r.semPaciente++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined; if (!eid) { r.semUnidade++; continue; }
    const dn = l.notif.slice(0, 10), k = `${cid}${cid10}${dn}`;
    if (chaveDup.has(k)) { r.duplicadas++; continue; } chaveDup.add(k);
    lote.push({ cidadaoId: cid, estabelecimentoId: eid, notificadorId: admin.id, cid10, prazo: "SEMANAL", classificacao: l.conclusao === 1 ? "CONFIRMADO" : l.conclusao === 2 ? "DESCARTADO" : "SUSPEITO",
      dataSintomas: (l.sintomas ?? l.notif).slice(0, 10), dataNotificacao: dn, observacao: `${l.numero ? `Nº SINAN ${l.numero} ` : ""}[SIGSS sinan ${l.chave}]`, encerradaEm: l.encerrado ? new Date(`${l.encerrado.slice(0, 10)}T12:00:00-03:00`) : null } as typeof notificacao.$inferInsert);
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(notificacao).values(lote.slice(i, i + 500)).onConflictDoNothing();
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
