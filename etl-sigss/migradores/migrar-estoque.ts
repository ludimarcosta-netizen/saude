// Importa o estoque atual do sistema antigo (última posição enviada ao BNAFAR por lote, a partir de 01/12/2026)
// a partir de um JSONL extraído fora do repositório. Idempotente: atualiza quantidade/CATMAT do lote existente.
// Uso: DATABASE_URL=<banco de migração> npx tsx scripts/migrar-estoque.ts <arquivo.jsonl> [dataMinima]
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { estabelecimento, loteEstoque, produto } from "../../sistema/src/db/schema";

type L = { cnes: string; catmat: string | null; tipo: string | null; lote: string; validade: string; cnpj: string | null; qtd: number; dia: string; produto: string | null; unidade: string | null };
const [arquivo, minimo = "2026-12-01"] = process.argv.slice(2);
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const UN: Record<string, string> = { COMPRIMIDO: "CP", UNIDADE: "UN", AMPOLA: "AMP", FRASCO: "FR", TUBO: "TUBO", CAPSULA: "CAP", "CÁPSULA": "CAP", CAIXA: "CX" };

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L).filter((l) => l.dia >= minimo);
  const r = { lidas: linhas.length, produtos: 0, lotesNovos: 0, lotesAtualizados: 0, semProduto: 0, estabelecimentosCriados: 0 };
  const estab = new Map<string, string>();
  const prods = new Map<string, string>();
  for (const l of linhas) {
    const nome = l.produto?.trim();
    if (!nome) { r.semProduto++; continue; }
    if (!estab.has(l.cnes)) {
      let [e] = await db.select().from(estabelecimento).where(eq(estabelecimento.cnes, l.cnes));
      if (!e) { [e] = await db.insert(estabelecimento).values({ cnes: l.cnes, nome: `CNES ${l.cnes}`, tipo: "UBS" }).returning(); r.estabelecimentosCriados++; }
      estab.set(l.cnes, e.id);
    }
    let pid = prods.get(nome);
    if (!pid) {
      let [p] = await db.select().from(produto).where(eq(produto.nome, nome));
      if (!p) { [p] = await db.insert(produto).values({ nome, unidade: UN[(l.unidade ?? "").toUpperCase()] ?? "UN", catmat: l.catmat, tipoProduto: l.tipo ?? "B" }).returning(); r.produtos++; }
      else if (!p.catmat && l.catmat) await db.update(produto).set({ catmat: l.catmat, tipoProduto: l.tipo ?? p.tipoProduto }).where(eq(produto.id, p.id));
      pid = p.id; prods.set(nome, pid);
    }
    const eid = estab.get(l.cnes)!;
    const [ex] = await db.select().from(loteEstoque).where(and(eq(loteEstoque.estabelecimentoId, eid), eq(loteEstoque.produtoId, pid), eq(loteEstoque.lote, l.lote), eq(loteEstoque.validade, l.validade)));
    if (ex) { await db.update(loteEstoque).set({ quantidade: l.qtd, cnpjFabricante: l.cnpj }).where(eq(loteEstoque.id, ex.id)); r.lotesAtualizados++; }
    else { await db.insert(loteEstoque).values({ estabelecimentoId: eid, produtoId: pid, lote: l.lote, validade: l.validade, quantidade: l.qtd, cnpjFabricante: l.cnpj }); r.lotesNovos++; }
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
