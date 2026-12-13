/**
 * Importa o modelo de laudo do laboratório (extrair-lab-modelo.py): linhas por procedimento e referências por idade/sexo. Idempotente: não duplica nem altera o que já existe.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-lab-modelo.ts <modelo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, inArray, isNull } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { labModeloLinha, labModeloReferencia } from "../src/db/schema";

type Linha = { tipo: "linha"; procedimento: string; ordem: number; campo: string; identacao: number; digitavel: boolean; unidade: string | null; valorPadrao: string | null; negrito: boolean };
type Ref = { tipo: "ref"; procedimento: string; ordem: number; idadeMin: number | null; idadeMax: number | null; sexo: string; texto: string; script: string | null };

const num = (v: string): number | null => { const t = v.trim().replace(",", "."); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null; };
/** Limites numéricos: o script do SIGSS é "mín;máx" (qualquer lado pode faltar); sem script tenta "x a y" no texto. Qualitativo ("NÃO REAGENTE") fica sem limite. */
export function limites(texto: string, script: string | null): { minimo: number | null; maximo: number | null } {
  const sc = script?.match(/^\s*([^;]*);([^;]*)\s*$/);
  if (sc) { const a = sc[1].trim() === "" ? null : num(sc[1]), b = sc[2].trim() === "" ? null : num(sc[2]); if ((sc[1].trim() === "" || a !== null) && (sc[2].trim() === "" || b !== null)) return { minimo: a, maximo: b }; }
  const tx = texto.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*(?:a|à|-|–)\s*(-?\d+(?:[.,]\d+)?)/i);
  if (tx) return { minimo: num(tx[1]), maximo: num(tx[2]) };
  return { minimo: null, maximo: null };
}

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-lab-modelo.ts <modelo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const itens = readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Linha | Ref);
  const linhas = itens.filter((x): x is Linha => x.tipo === "linha"), refs = itens.filter((x): x is Ref => x.tipo === "ref");
  const procs = [...new Set(linhas.map((l) => l.procedimento))];
  const existentes = procs.length ? await db.select().from(labModeloLinha).where(and(inArray(labModeloLinha.procedimento, procs), isNull(labModeloLinha.excluidoEm))) : [];
  const idPor = new Map(existentes.map((l) => [`${l.procedimento}|${l.ordem}`, l.id]));
  const novas = linhas.filter((l) => !idPor.has(`${l.procedimento}|${l.ordem}`));
  let linhasNovas = 0, refsNovas = 0;
  if (aplicar) {
    for (let i = 0; i < novas.length; i += 200) {
      const r = await db.insert(labModeloLinha).values(novas.slice(i, i + 200).map((l) => ({ procedimento: l.procedimento, ordem: l.ordem, campo: l.campo.slice(0, 120), identacao: l.identacao, digitavel: l.digitavel, unidade: l.unidade, valorPadrao: l.valorPadrao, negrito: l.negrito })))
        .onConflictDoNothing().returning();
      for (const x of r) idPor.set(`${x.procedimento}|${x.ordem}`, x.id);
      linhasNovas += r.length;
    }
  } else linhasNovas = novas.length;
  const ids = [...idPor.values()];
  const jaRef = ids.length ? await db.select().from(labModeloReferencia).where(inArray(labModeloReferencia.linhaId, ids)) : [];
  const chave = (linhaId: string, a: number, b: number, s: string, t: string) => `${linhaId}|${a}|${b}|${s}|${t}`;
  const vistas = new Set(jaRef.map((r) => chave(r.linhaId, r.idadeMinDias, r.idadeMaxDias, r.sexo, r.texto)));
  const paraInserir: (typeof labModeloReferencia.$inferInsert)[] = [];
  for (const r of refs) {
    const linhaId = idPor.get(`${r.procedimento}|${r.ordem}`);
    if (!linhaId && aplicar) continue;
    const sexo = ({ f: "F", m: "M" } as Record<string, string>)[r.sexo] ?? "A";
    const a = r.idadeMin ?? 0, b = r.idadeMax ?? 43800, texto = r.texto.trim().slice(0, 200);
    if (linhaId && vistas.has(chave(linhaId, a, b, sexo, texto))) continue;
    if (linhaId) vistas.add(chave(linhaId, a, b, sexo, texto));
    const { minimo, maximo } = limites(texto, r.script);
    if (linhaId) paraInserir.push({ linhaId, idadeMinDias: a, idadeMaxDias: b, sexo, texto, minimo: minimo === null ? null : String(minimo), maximo: maximo === null ? null : String(maximo) });
    else refsNovas++;
  }
  if (aplicar) for (let i = 0; i < paraInserir.length; i += 200) { await db.insert(labModeloReferencia).values(paraInserir.slice(i, i + 200)); refsNovas += Math.min(200, paraInserir.length - i); }
  console.log(JSON.stringify({ aplicar, procedimentos: procs.length, linhasNoArquivo: linhas.length, linhasNovas, refsNoArquivo: refs.length, refsNovas }));
}
if (process.argv[1]?.includes("migrar-lab-modelo")) main().finally(() => pool.end());
