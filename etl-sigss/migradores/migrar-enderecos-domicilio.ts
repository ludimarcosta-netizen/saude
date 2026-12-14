// Completa o endereço dos domicílios migrados (logradouro, bairro, número, complemento, CEP) a partir do cadastro do imóvel no sistema antigo
// (JSONL extraídos fora do repositório: enderecos-fam.jsonl, por família, e familias.jsonl, com os membros). Acha o domicílio novo pelo primeiro membro
// (CPF/CNS) que esteja numa família ativa e só preenche campos vazios. Idempotente.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-enderecos-domicilio.ts <enderecos-fam.jsonl> <familias.jsonl>
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";

type End = { fam: string; dnum: string | null; dcep: string | null; dcomp: string | null; rua: string | null; bairro: string | null };
type Mem = { fam: string; cpf: string | null; cns: string | null };
const [fEnd, fMem] = process.argv.slice(2);
if (!fEnd || !fMem) throw new Error("Uso: migrar-enderecos-domicilio.ts <enderecos-fam.jsonl> <familias.jsonl>");
const ler = <T>(f: string) => readFileSync(f, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as T);

async function main() {
  const ends = new Map(ler<End>(fEnd).map((e) => [e.fam, e]));
  const membroDom = new Map<string, string>(); // cpf/cns → domicílio novo
  const r = await db.execute(sql`select c.cpf, c.cns, f.domicilio_id from familia_membro m join cidadao c on c.id = m.cidadao_id join familia f on f.id = m.familia_id where f.ativa`);
  for (const x of r.rows as { cpf: string | null; cns: string | null; domicilio_id: string }[]) { if (x.cpf) membroDom.set(x.cpf, x.domicilio_id); if (x.cns) membroDom.set(x.cns, x.domicilio_id); }
  const doms = new Map<string, End>();
  for (const m of ler<Mem>(fMem)) {
    const e = ends.get(m.fam); if (!e) continue;
    const d = (m.cpf && membroDom.get(m.cpf)) || (m.cns && membroDom.get(m.cns));
    if (d && !doms.has(d)) doms.set(d, e);
  }
  const lista = [...doms.entries()];
  let atualizados = 0;
  for (let i = 0; i < lista.length; i += 500) {
    const vals = sql.join(lista.slice(i, i + 500).map(([id, e]) => sql`(${id}::uuid, ${e.rua?.slice(0, 200) ?? null}, ${e.bairro?.slice(0, 100) ?? null}, ${e.dnum && e.dnum !== "SN" ? e.dnum.slice(0, 20) : null}, ${e.dcomp?.slice(0, 100) ?? null}, ${e.dcep && /^\d{8}$/.test(e.dcep) ? e.dcep : null})`), sql`, `);
    atualizados += (await db.execute(sql`update domicilio d set
      logradouro = coalesce(nullif(d.logradouro, ''), v.rua), bairro = coalesce(nullif(d.bairro, ''), v.bairro), numero = coalesce(nullif(d.numero, ''), v.num),
      complemento = coalesce(nullif(d.complemento, ''), v.comp), cep = coalesce(nullif(d.cep, ''), v.cep)
      from (values ${vals}) as v(id, rua, bairro, num, comp, cep)
      where d.id = v.id and (d.logradouro is null or d.logradouro = '' or d.bairro is null or d.bairro = '')`)).rowCount ?? 0;
  }
  console.log(JSON.stringify({ domiciliosComEnderecoNoAntigo: lista.length, atualizados }));
}
main().finally(() => pool.end());
