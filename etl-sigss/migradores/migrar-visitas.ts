// Importa visitas domiciliares do último ano (JSONL extraído do sistema antigo fora do repositório:
// tb_registro_visita_domiciliar → tb_atv_acs_detalhe → tb_atv_acs). Os motivos já vêm como chaves de MOTIVOS_VISITA.
// Turno M/T/N → 1/2/3. Desfecho fora de 1–3 vira 1 (realizada). Idempotente por (cidadão, unidade, profissional, data).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-visitas.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, usuario, visitaDomiciliar } from "../../sistema/src/db/schema";
import { MOTIVOS_VISITA } from "../../sistema/src/server/visita";

type L = { data: string; turno: string | null; desf: number | null; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; motivos: string[] };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const TURNO: Record<string, number> = { M: 1, T: 2, N: 3 };

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const existentes = new Set((await db.select({ c: visitaDomiciliar.cidadaoId, e: visitaDomiciliar.estabelecimentoId, p: visitaDomiciliar.profissionalId, d: visitaDomiciliar.dataVisita }).from(visitaDomiciliar)).map((x) => `${x.c}|${x.e}|${x.p}|${x.d}`));

  const r = { lidos: linhas.length, importadas: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0 };
  const lote: (typeof visitaDomiciliar.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    const chave = `${cid}|${eid}|${pid}|${l.data}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    lote.push({ cidadaoId: cid, profissionalId: pid, estabelecimentoId: eid, dataVisita: l.data, turno: l.turno ? TURNO[l.turno.toUpperCase()] ?? null : null, desfecho: l.desf && l.desf >= 1 && l.desf <= 3 ? l.desf : 1, motivos: l.motivos.filter((m) => m in MOTIVOS_VISITA) });
    r.importadas++;
  }
  for (let i = 0; i < lote.length; i += 1000) await db.insert(visitaDomiciliar).values(lote.slice(i, i + 1000));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
