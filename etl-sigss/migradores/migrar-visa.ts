/**
 * Importa os estabelecimentos fiscalizados pela vigilância sanitária (extrair-visa.py). Idempotente: chave = documento (ou nome + tipo quando não há documento válido).
 * Documento inválido no SIGSS não é descartado: entra sem documento e o original vai para a observação. Documento repetido no arquivo: vale o primeiro.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-visa.ts <visa.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { visaEstabelecimento } from "../../sistema/src/db/schema";
import { cnpjValido } from "../../sistema/src/lib/domain/cnpj";
import { cpfValido } from "../../sistema/src/lib/domain/cpf";

type Estab = { tipo: "estab"; chave: string; tipoPessoa: "F" | "J"; nome: string; documento: string | null; nomeFantasia: string | null; proprietario: string | null; contador: string | null; inscricaoMunicipal: string | null;
  alvara: string | null; areaM2: number | null; inicioAtividade: string | null; contato: string | null; email: string | null; telefone1: string | null; cep: string | null; numero: string | null; complemento: string | null; ativo: boolean; cnaes: string[] };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-visa.ts <visa.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const itens = readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Estab).filter((x) => x.tipo === "estab");
  const existentes = await db.select({ doc: visaEstabelecimento.documento, nome: visaEstabelecimento.nome, tp: visaEstabelecimento.tipoPessoa }).from(visaEstabelecimento).where(isNull(visaEstabelecimento.excluidoEm));
  const docs = new Set(existentes.filter((e) => e.doc).map((e) => e.doc!)), nomes = new Set(existentes.map((e) => `${e.tp}|${e.nome.toLowerCase()}`));
  const r = { arquivo: itens.length, novos: 0, jaExistiam: 0, documentoRepetido: 0, documentoInvalido: 0 };
  const paraInserir: (typeof visaEstabelecimento.$inferInsert)[] = [];
  for (const x of itens) {
    const doc = (x.documento ?? "").replace(/\D/g, "");
    const valido = doc !== "" && (x.tipoPessoa === "J" ? cnpjValido(doc) : cpfValido(doc));
    if (doc !== "" && !valido) r.documentoInvalido++;
    const documento = valido ? doc : null;
    if (documento && docs.has(documento)) { if (existentes.some((e) => e.doc === documento)) r.jaExistiam++; else r.documentoRepetido++; continue; }
    const chaveNome = `${x.tipoPessoa}|${x.nome.toLowerCase()}`;
    if (!documento && nomes.has(chaveNome)) { r.jaExistiam++; continue; }
    if (documento) docs.add(documento); else nomes.add(chaveNome);
    r.novos++;
    paraInserir.push({ tipoPessoa: x.tipoPessoa, nome: x.nome.trim().slice(0, 200), documento, nomeFantasia: x.nomeFantasia, proprietario: x.proprietario, contador: x.contador, inscricaoMunicipal: x.inscricaoMunicipal,
      alvara: x.alvara, areaM2: x.areaM2 != null ? String(Number(x.areaM2).toFixed(2)) : null, inicioAtividade: x.inicioAtividade, cnaes: (x.cnaes ?? []).filter((c) => /^\d{7}$/.test(c)), contato: x.contato, email: x.email,
      telefone1: x.telefone1, cep: x.cep && /^\d{8}$/.test(x.cep) ? x.cep : null, numero: x.numero, complemento: x.complemento, ativo: x.ativo,
      observacao: doc !== "" && !valido ? `Documento inválido no SIGSS: ${doc}` : null });
  }
  if (aplicar) for (let i = 0; i < paraInserir.length; i += 200) await db.insert(visaEstabelecimento).values(paraInserir.slice(i, i + 200));
  console.log(JSON.stringify({ aplicar, ...r }));
}
if (process.argv[1]?.includes("migrar-visa")) main().finally(() => pool.end());
