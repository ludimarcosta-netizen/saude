// Preenche atendimento.procedimento (SIGTAP, 10 dígitos) dos atendimentos já migrados, a partir de um JSONL
// extraído do sistema antigo fora do repositório (tb_procedimentos_realizados → tb_procdimentos_cia).
// Escolhe o primeiro procedimento do atendimento, preferindo códigos que não sejam os locais "0098…".
// Idempotente: só atualiza atendimento com procedimento vazio. Casa por (cidadão, profissional, unidade, data/hora).
// Uso: DATABASE_URL=<banco de migração> npx tsx scripts/migrar-procedimentos.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { atendimento, cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";

type P = { data: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; proc: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`); // horário de Brasília

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as P);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);

  const r = { lidos: linhas.length, atualizados: 0, semAtendimento: 0, invalidos: 0 };
  const pendentes: { id: string; proc: string }[] = [];
  const chaves = new Map<string, string>(); // chave → id do atendimento sem procedimento
  for (const a of await db.select({ id: atendimento.id, c: atendimento.cidadaoId, p: atendimento.profissionalId, e: atendimento.estabelecimentoId, t: atendimento.criadoEm }).from(atendimento).where(isNull(atendimento.procedimento))) chaves.set(`${a.c}|${a.p}|${a.e}|${a.t.getTime()}`, a.id);
  for (const l of linhas) {
    if (!l.proc || !/^\d{10}$/.test(l.proc)) { r.invalidos++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    const id = cid && pid && eid ? chaves.get(`${cid}|${pid}|${eid}|${instante(l.data).getTime()}`) : undefined;
    if (!id) { r.semAtendimento++; continue; }
    chaves.delete(`${cid}|${pid}|${eid}|${instante(l.data).getTime()}`);
    pendentes.push({ id, proc: l.proc });
  }
  for (let i = 0; i < pendentes.length; i += 2000) {
    const lote = pendentes.slice(i, i + 2000);
    const valores = sql.join(lote.map((x) => sql`(${x.id}::uuid, ${x.proc})`), sql`, `);
    await db.execute(sql`update atendimento a set procedimento = v.proc from (values ${valores}) as v(id, proc) where a.id = v.id and a.procedimento is null`);
    r.atualizados += lote.length;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
