// Importa atendimentos do sistema antigo (JSONL extraído fora do repositório) como atendimentos FINALIZADOS.
// Paciente: por CPF, depois CNS (cidadãos já migrados). Profissional: pelo login (usuários já migrados).
// Idempotente: ignora atendimento com mesmo (cidadão, profissional, estabelecimento, data/hora).
// Uso: DATABASE_URL=<banco de migração> npx tsx scripts/migrar-atendimentos.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { atendimento, cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";

type A = { data: string; fim: string | null; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; S: string | null; O: string | null; A: string | null; P: string | null; cid: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`); // horário de Brasília
const cid10 = (c: string | null) => (c && /^[A-Z]\d{2}\d?$/.test(c.toUpperCase()) ? (c.length === 4 ? `${c.slice(0, 3)}.${c[3]}` : c).toUpperCase() : null);

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as A);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const existentes = new Set<string>();
  for (const a of await db.select({ c: atendimento.cidadaoId, p: atendimento.profissionalId, e: atendimento.estabelecimentoId, t: atendimento.criadoEm }).from(atendimento)) existentes.add(`${a.c}|${a.p}|${a.e}|${a.t.getTime()}`);

  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, estabelecimentosCriados: 0 };
  const lote: (typeof atendimento.$inferInsert)[] = [];
  const gravar = async () => { if (lote.length) { await db.insert(atendimento).values(lote.splice(0)); } };
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    if (!pid) { r.semProfissional++; continue; }
    if (!l.cnes) { r.semUnidade++; continue; }
    let eid = porCnes.get(l.cnes);
    if (!eid) { [{ id: eid }] = await db.insert(estabelecimento).values({ cnes: l.cnes, nome: `CNES ${l.cnes}`, tipo: "UBS" }).returning({ id: estabelecimento.id }); porCnes.set(l.cnes, eid); r.estabelecimentosCriados++; }
    const quando = instante(l.data), fim = l.fim ? instante(l.fim) : quando;
    const chave = `${cid}|${pid}|${eid}|${quando.getTime()}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    lote.push({ cidadaoId: cid, profissionalId: pid, estabelecimentoId: eid, subjetivo: l.S ?? "", objetivo: l.O ?? "", avaliacao: l.A ?? "", plano: l.P ?? "", cid10: cid10(l.cid), status: "FINALIZADO", finalizadoEm: fim, criadoEm: quando, atualizadoEm: fim });
    r.importados++;
    if (lote.length >= 1000) await gravar();
  }
  await gravar();
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
