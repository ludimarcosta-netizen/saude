// Importa os convênios do SIGSS (10 registros). Lê um JSONL de linhas {nome, ans, restrito, hospitalar, excluido} extraído fora do repositório.
// Idempotente (nome único). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-convenios.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { convenio } from "../../sistema/src/db/schema";

type L = { nome: string | null; ans: string | null; restrito: string | null; hospitalar: string | null; excluido: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  let importados = 0;
  for (const l of linhas) {
    const nome = l.nome?.trim().replace(/\s+/g, " "); if (!nome) continue;
    const r = await db.insert(convenio).values({ nome, codigoAns: l.ans && /^\d{6}$/.test(l.ans) ? l.ans : null, restrito: l.restrito === "t", usoHospitalar: l.hospitalar === "t", ativo: l.excluido !== "t" }).onConflictDoNothing().returning({ id: convenio.id });
    importados += r.length;
  }
  console.log(JSON.stringify({ lidos: linhas.length, importados }));
}
main().finally(() => pool.end());
