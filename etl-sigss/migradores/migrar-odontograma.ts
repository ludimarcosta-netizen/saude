// Importa o odontograma dos planos de tratamento já migrados (JSONL extraído do sistema antigo fora do repositório: tb_odonto_denticao_plano,
// só os dentes com algum achado). Casa o plano por (cidadão, unidade, profissional, data de início), como em migrar-odonto-planos.ts;
// plano não migrado é ignorado. Dente fora da numeração FDI é descartado. "ausente" = o antigo marcava que não há dente (e não é extração registrada).
// Idempotente (único por plano+dente). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-odontograma.ts <dentes.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, planoOdonto, planoOdontoDente, usuario } from "../../sistema/src/db/schema";
import { denteValido } from "../../sistema/src/server/odonto";

type L = { ini: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; cnsProf?: string | null; dente: number; tem: boolean; extraido: boolean; extracao: boolean; rx: boolean; sulco: boolean };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnsProf = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login, cns: usuario.cns }).from(usuario)) { porLogin.set(u.login, u.id); if (u.cns) porCnsProf.set(u.cns, u.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const planos = new Map<string, string>();
  for (const p of await db.select({ id: planoOdonto.id, c: planoOdonto.cidadaoId, e: planoOdonto.estabelecimentoId, p: planoOdonto.profissionalId, i: planoOdonto.inicio }).from(planoOdonto)) planos.set(`${p.c}|${p.e}|${p.p}|${String(p.i).slice(0, 10)}`, p.id);
  const r = { lidos: linhas.length, importados: 0, semPlano: 0, denteInvalido: 0 };
  const lote: (typeof planoOdontoDente.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    const pid = (l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined) ?? (l.cnsProf ? porCnsProf.get(l.cnsProf) : undefined); // login do atendimento; senão o profissional do plano (CNS)
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    const planoId = cid && pid && eid ? planos.get(`${cid}|${eid}|${pid}|${l.ini.slice(0, 10)}`) : undefined;
    if (!planoId) { r.semPlano++; continue; }
    if (!denteValido(l.dente)) { r.denteInvalido++; continue; }
    lote.push({ planoId, dente: l.dente, ausente: !l.tem && !l.extraido, extraido: l.extraido, extracaoPrevista: l.extracao, raioX: l.rx, sulcoPigmentado: l.sulco });
  }
  for (let i = 0; i < lote.length; i += 1000) {
    const res = await db.insert(planoOdontoDente).values(lote.slice(i, i + 1000)).onConflictDoNothing().returning({ id: planoOdontoDente.id });
    r.importados += res.length;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
