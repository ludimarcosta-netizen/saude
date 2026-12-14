// Importa as chegadas para triagem do SIGSS (JSONL de scripts/legado/extrair-chegadas.py, fora do repositório).
// Liga o paciente por CPF/CNS e a unidade pelo CNES. Idempotente por (paciente, unidade, momento da chegada).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-chegadas.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { chegadaTriagem, cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";

type L = { chegada: string | null; faltante: string | null; saida: string | null; dia: string | null; acompanhante: string | null; cpf: string | null; cns: string | null; cnes: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  const porCnes = new Map((await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)).map((e) => [e.cnes, e.id]));
  const [resp] = await db.select({ id: usuario.id }).from(usuario).limit(1);
  const jaTem = new Set((await db.select({ c: chegadaTriagem.cidadaoId, e: chegadaTriagem.estabelecimentoId, t: chegadaTriagem.chegouEm }).from(chegadaTriagem)).map((x) => `${x.c}|${x.e}|${x.t.getTime()}`));
  const r = { linhas: linhas.length, importadas: 0, semCidadao: 0, semUnidade: 0, semData: 0, jaExistiam: 0 };
  const lote: (typeof chegadaTriagem.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semCidadao++; continue; }
    const est = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!est) { r.semUnidade++; continue; }
    const quando = l.chegada ? new Date(/(Z|[+-]\d{2}(:?\d{2})?)$/.test(l.chegada) && l.chegada.includes("T") ? l.chegada : `${l.chegada.replace(" ", "T")}-03:00`) : null;
    if (!quando || Number.isNaN(quando.getTime())) { r.semData++; continue; }
    const chave = `${cid}|${est}|${quando.getTime()}`;
    if (jaTem.has(chave)) { r.jaExistiam++; continue; }
    jaTem.add(chave);
    const saiu = l.saida && l.dia ? new Date(`${l.dia}T${l.saida}-03:00`) : null;
    lote.push({ cidadaoId: cid, estabelecimentoId: est, registradoPorId: resp.id, chegouEm: quando, acompanhante: l.acompanhante, faltante: l.faltante === "t", saiuEm: saiu && !Number.isNaN(saiu.getTime()) ? saiu : null });
  }
  for (let i = 0; i < lote.length; i += 1000) { await db.insert(chegadaTriagem).values(lote.slice(i, i + 1000)); }
  r.importadas = lote.length;
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
