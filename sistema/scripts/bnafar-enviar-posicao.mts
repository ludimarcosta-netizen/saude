// Envia a posição de estoque de uma unidade ao SI-BNAFAR. Uso:
//   npx tsx scripts/bnafar-enviar-posicao.mts <cnes> [homologacao|producao] [--pular N] [--max N] [--enviar]
// Sem --enviar só valida e mostra o resumo. Credencial: ~/.bnafar-token (homologação) ou
// ~/.bnafar-prd-token (produção), 2 linhas: usuário e senha. Nunca imprime a senha.

process.loadEnvFile?.(".env");
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { and, eq, gt } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { estabelecimento, loteEstoque, produto } from "../src/db/schema";
import { autenticar, enviar, type Ambiente } from "../src/lib/integracoes/bnafar/cliente";
import { montarPosicao, type ItemPosicao } from "../src/lib/integracoes/bnafar/posicao";

const [cnes, ambArg = "homologacao"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const amb = ambArg as Ambiente;
const max = Number(process.argv[process.argv.indexOf("--max") + 1]) || Infinity;
const pular = process.argv.includes("--pular") ? Number(process.argv[process.argv.indexOf("--pular") + 1]) || 0 : 0; // pula os N primeiros já enviados (evita duplicar)
const ibge = process.env.ESUS_IBGE ?? "520547";
if (!cnes || !["homologacao", "producao"].includes(amb)) throw new Error("uso: <cnes> [homologacao|producao] [--pular N] [--max N] [--enviar]");

const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.cnes, cnes));
if (!est) throw new Error(`CNES ${cnes} não cadastrado`);
const linhas = await db
  .select({ catmat: produto.catmat, tipo: produto.tipoProduto, lote: loteEstoque.lote, validade: loteEstoque.validade, cnpj: loteEstoque.cnpjFabricante, qtd: loteEstoque.quantidade })
  .from(loteEstoque)
  .innerJoin(produto, eq(produto.id, loteEstoque.produtoId))
  .where(and(eq(loteEstoque.estabelecimentoId, est.id), gt(loteEstoque.quantidade, 0)));

const validos: ItemPosicao[] = [];
let semCatmat = 0, catmatRuim = 0, semCnpj = 0;
for (const l of linhas) {
  if (!l.catmat) { semCatmat++; continue; }
  if (!/^BR\d{6,8}(U\d{4})?$/.test(l.catmat)) { catmatRuim++; continue; }
  if (!l.cnpj || !/^\d{14}$/.test(l.cnpj)) { semCnpj++; continue; }
  validos.push({ catmat: l.catmat, tipoProduto: l.tipo, lote: l.lote, validade: String(l.validade), cnpjFabricante: l.cnpj, quantidade: l.qtd });
}
const itens = validos.slice(pular, pular + max);
const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
// O BNAFAR aceita de 1 a 100 itens por envio (MSG45): envia em lotes de 100.
const LOTE = 100;
const base = `POS-${ontem.replaceAll("-", "")}-${cnes}`;
const posicoes = Array.from({ length: Math.ceil(itens.length / LOTE) }, (_, k) => montarPosicao(cnes, ontem, `${base}-${k + 1}`, itens.slice(k * LOTE, (k + 1) * LOTE)));
console.log(JSON.stringify({ cnes, ambiente: amb, lotes: linhas.length, enviaveis: validos.length, noEnvio: itens.length, semCatmat, catmatForaDoPadrao: catmatRuim, semCnpj }));

if (process.argv.includes("--enviar")) {
  const [u, s] = readFileSync(join(homedir(), amb === "producao" ? ".bnafar-prd-token" : ".bnafar-token"), "utf8").split(/\r?\n/).filter(Boolean);
  const token = await autenticar(amb, u, s);
  for (const [k, posicao] of posicoes.entries()) {
    const r = await enviar(amb, token, ibge, "posicao-estoque", posicao);
    console.log(JSON.stringify({ envio: k + 1, de: posicoes.length, itens: posicao.itens.length, http: r.status, resposta: r.json ?? r.texto }).slice(0, 600));
  }
}
await pool.end();
