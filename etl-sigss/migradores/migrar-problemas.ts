// Importa a lista de problemas/condições do sistema antigo (JSONL de scripts/legado/extrair-problemas.py, fora do repositório).
// Paciente por CPF/CNS, unidade por CNES e registrador pelo login do atendimento (sem os três, o problema é pulado). Idempotente pela chave na observação.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-problemas.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, problema, usuario } from "../../sistema/src/db/schema";

type L = { chave: number; descricao: string | null; status: string | null; cid: string | null; cidDescr: string | null; ciap: string | null; em: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; obs: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const cid10 = (c: string | null) => (c && /^[A-Za-z]\d{2}\.?\d{0,2}$/.test(c.trim()) ? (c.trim().length === 4 && !c.includes(".") ? `${c.slice(0, 3)}.${c[3]}` : c.trim()).toUpperCase() : null);
const SIT: Record<string, string> = { ATIVO: "ATIVO", LATENTE: "LATENTE", RESOLVIDO: "RESOLVIDO", INATIVO: "RESOLVIDO" };

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const jaTem = new Set<string>();
  for (const p of await db.select({ o: problema.observacao }).from(problema)) { const m = p.o?.match(/\[SIGSS (\d+)\]/); if (m) jaTem.add(m[1]); }
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, semDescricao: 0 };
  const lote: (typeof problema.$inferInsert)[] = [];
  for (const l of linhas) {
    if (jaTem.has(String(l.chave))) { r.jaExistiam++; continue; }
    // no SIGSS a maioria dos problemas não tem texto: o problema é o próprio CID/CIAP
    const descricao = l.descricao?.trim() || l.cidDescr?.trim() || (l.ciap ? `CIAP ${l.ciap}` : l.cid ? `CID ${l.cid}` : ""); if (!descricao || descricao.length < 3) { r.semDescricao++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns)); if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined; if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined; if (!eid) { r.semUnidade++; continue; }
    const em = new Date(`${l.em.slice(0, 19)}-03:00`);
    lote.push({ cidadaoId: cid, estabelecimentoId: eid, registradoPorId: pid, descricao: descricao.slice(0, 300), cid10: cid10(l.cid), ciap: l.ciap && /^[A-Za-z]\d{2}$/.test(l.ciap.trim()) ? l.ciap.trim().toUpperCase() : null,
      situacao: SIT[(l.status ?? "ATIVO").toUpperCase()] ?? "ATIVO", inicioEm: l.em.slice(0, 10), observacao: `${l.obs ? `${l.obs.slice(0, 450)} ` : ""}[SIGSS ${l.chave}]`, criadoEm: em, atualizadoEm: em } as typeof problema.$inferInsert);
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(problema).values(lote.slice(i, i + 500));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
