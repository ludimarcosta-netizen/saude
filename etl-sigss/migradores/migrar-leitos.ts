// Importa os leitos ativos do sistema antigo (JSONL extraído fora do repositório: tb_hosp_leitos → quartos → setores).
// Código do leito = <setor abreviado>-<quarto>-<leito>. Tipo UTI quando o setor cita UTI/CTI; senão ENFERMARIA.
// Idempotente (índice único estabelecimento+código). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-leitos.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { estabelecimento, leito } from "../../sistema/src/db/schema";

type L = { cnes: string | null; setor: string; quarto: string; leito: string };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const sigla = (setor: string) => sem(setor).split(" ").map((p) => p[0]).join("").slice(0, 4); // ALA DIREITA → AD

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCnes = new Map((await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)).map((e) => [e.cnes, e.id]));
  const r = { lidos: linhas.length, criados: 0, semUnidade: 0 };
  for (const l of linhas) {
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    const setor = l.setor.replace(/\s+/g, " ").trim();
    const codigo = `${sigla(setor)}-${l.quarto}-${l.leito}`.slice(0, 30);
    const tipo = /\b(UTI|CTI)\b/.test(sem(setor)) ? "UTI" : "ENFERMARIA";
    const ins = await db.insert(leito).values({ estabelecimentoId: eid, codigo, setor, tipo }).onConflictDoNothing().returning({ id: leito.id });
    r.criados += ins.length;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
