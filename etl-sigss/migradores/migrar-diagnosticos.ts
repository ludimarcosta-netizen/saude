// Importa as hipóteses diagnósticas do último ano (JSONL extraído do sistema antigo fora do repositório: tb_hipotese_diagnostica + tb_cid).
// Liga ao atendimento migrado por (cidadão, profissional, unidade, data/hora), grava em atendimento_diagnostico e, se o atendimento
// não tem CID principal, usa o primeiro diagnóstico (o PEC exige ao menos um). Idempotente. Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-diagnosticos.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { atendimento, atendimentoDiagnostico, cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";

type L = { data: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; cid: string; sit: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`).getTime();

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const atends = new Map<string, string>();
  for (const a of await db.select({ id: atendimento.id, c: atendimento.cidadaoId, p: atendimento.profissionalId, e: atendimento.estabelecimentoId, t: atendimento.criadoEm }).from(atendimento)) atends.set(`${a.c}|${a.p}|${a.e}|${a.t.getTime()}`, a.id);

  const r = { lidos: linhas.length, diagnosticos: 0, semAtendimento: 0, cidInvalido: 0, principaisPreenchidos: 0 };
  const lote: (typeof atendimentoDiagnostico.$inferInsert)[] = [];
  const primeiro = new Map<string, string>();
  const vistos = new Set<string>();
  for (const l of linhas) {
    const cid = l.cid.replace(".", "").trim().toUpperCase();
    if (!/^[A-Z]\d{2}\d?$/.test(cid)) { r.cidInvalido++; continue; }
    const c = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    const id = c && pid && eid ? atends.get(`${c}|${pid}|${eid}|${instante(l.data)}`) : undefined;
    if (!id) { r.semAtendimento++; continue; }
    if (vistos.has(`${id}|${cid}`)) continue;
    vistos.add(`${id}|${cid}`);
    if (!primeiro.has(id)) primeiro.set(id, cid);
    lote.push({ atendimentoId: id, cid10: cid, situacao: l.sit === "CONFIRMADO" ? "CONFIRMADO" : "PRESUMIDO" });
  }
  for (let i = 0; i < lote.length; i += 2000) {
    const res = await db.insert(atendimentoDiagnostico).values(lote.slice(i, i + 2000)).onConflictDoNothing().returning({ id: atendimentoDiagnostico.id });
    r.diagnosticos += res.length;
  }
  const alvo = [...primeiro];
  for (let i = 0; i < alvo.length; i += 2000) {
    const valores = sql.join(alvo.slice(i, i + 2000).map(([id, cid]) => sql`(${id}::uuid, ${cid})`), sql`, `);
    const res = await db.execute(sql`update atendimento a set cid10 = v.cid from (values ${valores}) as v(id, cid) where a.id = v.id and (a.cid10 is null or a.cid10 = '')`);
    r.principaisPreenchidos += res.rowCount ?? 0;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
