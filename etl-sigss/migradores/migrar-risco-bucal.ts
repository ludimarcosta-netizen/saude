// Importa as estratificações de risco em saúde bucal (edição 3) do SIGSS (JSONL de scripts/legado/extrair-risco-bucal.py, fora do repositório).
// Paciente por CPF/CNS, unidade por CNES, profissional pelo login. O total é conferido contra o do SIGSS. Idempotente: chave na tabela de importação do JSON `criterios.__sigss`.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-risco-bucal.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, riscoSaudeBucal, usuario } from "../../sistema/src/db/schema";
import { classificarRiscoBucal } from "../../sistema/src/server/risco-bucal";

type L = { chave: number; em: string; pontos: number; risco: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; c: Record<string, string | null> };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, { id: string; nasc: string }>(), porCns = new Map<string, { id: string; nasc: string }>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns, nasc: cidadao.nascimento }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, { id: c.id, nasc: c.nasc }); if (c.cns) porCns.set(c.cns, { id: c.id, nasc: c.nasc }); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const jaTem = new Set<string>();
  for (const x of await db.select({ c: riscoSaudeBucal.criterios }).from(riscoSaudeBucal)) { const k = (x.c as Record<string, number>).__sigss; if (k) jaTem.add(String(k)); }
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, totalDivergente: 0, classeDivergente: 0 };
  const lote: (typeof riscoSaudeBucal.$inferInsert)[] = [];
  for (const l of linhas) {
    if (jaTem.has(String(l.chave))) { r.jaExistiam++; continue; }
    const p = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns)); if (!p) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined; if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined; if (!eid) { r.semUnidade++; continue; }
    const criterios: Record<string, number> = {};
    for (const [k, v] of Object.entries(l.c)) if (v != null && v !== "") criterios[k] = Number(v);
    const em = new Date(`${l.em.slice(0, 19)}-03:00`);
    const crianca = (em.getTime() - new Date(`${p.nasc}T12:00:00Z`).getTime()) / 31557600000 < 6;
    const calc = classificarRiscoBucal(criterios, crianca);
    if (calc.pontos !== l.pontos) r.totalDivergente++;
    if (calc.risco !== (l.risco === "MÉDIO" ? "MEDIO" : l.risco)) r.classeDivergente++;
    // o histórico guarda o que o SIGSS gravou (total e classe originais)
    lote.push({ cidadaoId: p.id, estabelecimentoId: eid, registradoPorId: pid, criterios: { ...criterios, __sigss: l.chave } as never, pontos: l.pontos, risco: l.risco === "MÉDIO" ? "MEDIO" : l.risco, crianca, criadoEm: em, atualizadoEm: em } as typeof riscoSaudeBucal.$inferInsert);
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 300) await db.insert(riscoSaudeBucal).values(lote.slice(i, i + 300));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
