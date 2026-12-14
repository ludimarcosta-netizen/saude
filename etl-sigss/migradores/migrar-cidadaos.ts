// Importa cidadãos do sistema antigo a partir de um JSONL extraído (fora do repositório).
// Uso: DATABASE_URL=<banco de migração> npx tsx scripts/migrar-cidadaos.ts <arquivo.jsonl>
// Idempotente: ignora quem já existe por CPF ou CNS. CPF/CNS inválidos viram nulos e são contados.
import { readFileSync } from "node:fs";
import { and, inArray, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao } from "../../sistema/src/db/schema";
import { cnsValido } from "../../sistema/src/lib/domain/cns";
import { cpfValido, limparDigitos } from "../../sistema/src/lib/domain/cpf";
import { chaveFonetica } from "../../sistema/src/lib/domain/fonetica";

type Linha = { nome: string; social: string | null; nasc: string | null; sexo: string; cpf: string | null; cns: string | null; mae: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as Linha); // COPY do psql duplica a barra invertida
  const r = { lidas: linhas.length, importadas: 0, jaExistiam: 0, semNascimento: 0, cpfInvalido: 0, cnsInvalido: 0, duplicadasNoArquivo: 0 };
  const vistos = new Set<string>();
  const novos: (typeof cidadao.$inferInsert)[] = [];
  for (const l of linhas) {
    const nome = l.nome?.trim();
    if (!nome || nome.length < 2) continue;
    if (!l.nasc) { r.semNascimento++; continue; }
    let cpf: string | null = l.cpf ? limparDigitos(l.cpf) : null;
    if (cpf && !cpfValido(cpf)) { r.cpfInvalido++; cpf = null; }
    let cns: string | null = l.cns ? limparDigitos(l.cns) : null;
    if (cns && !cnsValido(cns)) { r.cnsInvalido++; cns = null; }
    const chave = cpf ?? cns ?? `${chaveFonetica(nome)}|${l.nasc}|${l.mae ?? ""}`;
    if (vistos.has(chave)) { r.duplicadasNoArquivo++; continue; }
    vistos.add(chave);
    novos.push({ nome, nomeSocial: l.social, chaveFonetica: chaveFonetica(nome), nascimento: l.nasc, sexo: l.sexo === "F" ? "F" : "M", cns, cpf, nomeMae: l.mae });
  }
  // remove quem já existe (por CPF/CNS), em lotes
  const existentes = new Set<string>();
  for (let i = 0; i < novos.length; i += 5000) {
    const lote = novos.slice(i, i + 5000);
    const cpfs = lote.map((n) => n.cpf).filter((x): x is string => !!x), cnss = lote.map((n) => n.cns).filter((x): x is string => !!x);
    if (cpfs.length) for (const e of await db.select({ v: cidadao.cpf }).from(cidadao).where(inArray(cidadao.cpf, cpfs))) existentes.add(e.v!);
    if (cnss.length) for (const e of await db.select({ v: cidadao.cns }).from(cidadao).where(inArray(cidadao.cns, cnss))) existentes.add(e.v!);
  }
  // sem CPF/CNS: identifica por nome fonético + nascimento + nome da mãe
  const semDoc = new Set<string>();
  for (const e of await db.select({ f: cidadao.chaveFonetica, n: cidadao.nascimento, m: cidadao.nomeMae }).from(cidadao).where(and(isNull(cidadao.cpf), isNull(cidadao.cns)))) semDoc.add(`${e.f}|${e.n}|${e.m ?? ""}`);
  const inserir = novos.filter((n) => (n.cpf || n.cns ? !((n.cpf && existentes.has(n.cpf)) || (n.cns && existentes.has(n.cns))) : !semDoc.has(`${n.chaveFonetica}|${n.nascimento}|${n.nomeMae ?? ""}`)));
  r.jaExistiam = novos.length - inserir.length;
  for (let i = 0; i < inserir.length; i += 1000) await db.insert(cidadao).values(inserir.slice(i, i + 1000));
  r.importadas = inserir.length;
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
