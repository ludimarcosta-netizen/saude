// Preenche telefone, e-mail e endereço dos cidadãos já migrados, a partir de um JSONL extraído do sistema antigo
// fora do repositório (def_entidades + def_logradouros + def_localidades). Casa por CPF, depois CNS.
// Só preenche campos VAZIOS (nunca sobrescreve o que já foi digitado) e só aceita valores no formato do cadastro novo
// (telefone 10–11 dígitos, CEP 8 dígitos, e-mail válido). Raça/cor: id antigo → domínio LEDI (1 branca, 2 preta, 4 parda... conforme RACA abaixo);
// nacionalidade: só o id 1 (brasileira) é migrado, os demais ficam vazios. Idempotente. Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-contatos.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao } from "../../sistema/src/db/schema";
import { contatoSchema } from "../../sistema/src/server/cidadao";

type L = { cpf: string | null; cns: string | null; tel: string | null; email: string | null; num: string | null; comp: string | null; cep: string | null; rua: string | null; bairro: string | null; raco?: number | null; naci?: number | null; pai?: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

// def_raca_cor do sistema antigo (id → código LEDI): 1 branca→1, 2 preta→2, 3 amarela→4, 4 parda→3, 5 indígena→5; 9 (sem informação) não migra.
const RACA: Record<number, string> = { 1: "1", 2: "2", 3: "4", 4: "3", 5: "5" };

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  const r = { lidos: linhas.length, atualizados: 0, semPaciente: 0, camposInvalidosDescartados: 0 };
  const lote: { id: string; v: Record<string, string | undefined> }[] = [];
  for (const l of linhas) {
    const id = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!id) { r.semPaciente++; continue; }
    const bruto: Record<string, string | null | undefined> = { telefone: l.tel, email: l.email, cep: l.cep, logradouro: l.rua, numero: l.num, complemento: l.comp, bairro: l.bairro, racaCor: l.raco ? RACA[l.raco] : null, nacionalidade: l.naci === 1 ? "1" : null, nomePai: l.pai };
    const v: Record<string, string | undefined> = {};
    for (const [k, val] of Object.entries(bruto)) {
      if (!val) continue;
      const ok = contatoSchema.shape[k as keyof typeof contatoSchema.shape].safeParse(val);
      if (ok.success && ok.data) v[k] = String(ok.data); else r.camposInvalidosDescartados++;
    }
    if (Object.keys(v).length) lote.push({ id, v });
  }
  const COLUNA: Record<string, string> = { telefone: "telefone", email: "email", cep: "cep", logradouro: "logradouro", numero: "numero", complemento: "complemento", bairro: "bairro", racaCor: "raca_cor", nacionalidade: "nacionalidade", nomePai: "nome_pai" };
  const col = (k: string) => sql.raw(`"${COLUNA[k]}"`);
  for (let i = 0; i < lote.length; i += 500) {
    for (const k of ["telefone", "email", "cep", "logradouro", "numero", "complemento", "bairro", "racaCor", "nacionalidade", "nomePai"]) {
      const itens = lote.slice(i, i + 500).filter((x) => x.v[k]);
      if (!itens.length) continue;
      const valores = sql.join(itens.map((x) => sql`(${x.id}::uuid, ${k === "racaCor" || k === "nacionalidade" ? Number(x.v[k]) : x.v[k]}${k === "racaCor" || k === "nacionalidade" ? sql.raw("::int") : sql.raw("")})`), sql`, `);
      const res = await db.execute(sql`update cidadao c set ${col(k)} = v.val from (values ${valores}) as v(id, val) where c.id = v.id and (c.${col(k)} is null${k === "racaCor" || k === "nacionalidade" ? sql.raw("") : sql` or c.${col(k)} = ''`})`);
      r.atualizados += res.rowCount ?? 0;
    }
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
