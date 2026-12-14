// Preenche município de nascimento (IBGE de 7 dígitos) e situação de rua dos cidadãos migrados (JSONL extraído do sistema antigo fora do repositório:
// def_cidades.cida_cod, de 6 dígitos, mais o dígito verificador do IBGE; tb_info_saude_entidade_fisica.isen_is_situacao_rua).
// Só preenche campos vazios; situação de rua "nula" no antigo continua não informada (nunca vira "não"). Idempotente.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-nascimento-rua.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao } from "../../sistema/src/db/schema";

type L = { cpf: string | null; cns: string | null; ibge6: string | null; rua: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

/** Dígito verificador do código IBGE do município (pesos 1,2 alternados; produtos ≥ 10 somam os dígitos). */
export function ibge7(c6: string): string | null {
  if (!/^\d{6}$/.test(c6)) return null;
  const soma = [...c6].reduce((a, d, i) => { const p = Number(d) * (i % 2 === 0 ? 1 : 2); return a + (p >= 10 ? Math.floor(p / 10) + (p % 10) : p); }, 0);
  return c6 + String((10 - (soma % 10)) % 10);
}

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  const nasc: { id: string; v: string }[] = [], rua: { id: string; v: boolean }[] = [];
  let semPaciente = 0;
  for (const l of linhas) {
    const id = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!id) { semPaciente++; continue; }
    const m = l.ibge6 ? ibge7(l.ibge6) : null;
    if (m) nasc.push({ id, v: m });
    if (l.rua === "t") rua.push({ id, v: true }); else if (l.rua === "f") rua.push({ id, v: false });
  }
  let atualizadosNasc = 0, atualizadosRua = 0;
  for (let i = 0; i < nasc.length; i += 1000) {
    const vals = sql.join(nasc.slice(i, i + 1000).map((x) => sql`(${x.id}::uuid, ${x.v})`), sql`, `);
    atualizadosNasc += (await db.execute(sql`update cidadao c set municipio_nascimento_ibge = v.val from (values ${vals}) as v(id, val) where c.id = v.id and (c.municipio_nascimento_ibge is null or c.municipio_nascimento_ibge = '')`)).rowCount ?? 0;
  }
  for (let i = 0; i < rua.length; i += 1000) {
    const vals = sql.join(rua.slice(i, i + 1000).map((x) => sql`(${x.id}::uuid, ${x.v}::boolean)`), sql`, `);
    atualizadosRua += (await db.execute(sql`update cidadao c set situacao_rua = v.val from (values ${vals}) as v(id, val) where c.id = v.id and c.situacao_rua is null`)).rowCount ?? 0;
  }
  console.log(JSON.stringify({ lidos: linhas.length, semPaciente, atualizadosNasc, atualizadosRua }));
}
if (process.argv[1]?.endsWith("migrar-nascimento-rua.ts")) main().finally(() => pool.end());
