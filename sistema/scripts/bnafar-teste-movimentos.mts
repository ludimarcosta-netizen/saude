// Prova em HOMOLOGAÇÃO: entrada, saída e dispensação com os 3 primeiros lotes válidos de uma unidade.
process.loadEnvFile?.(".env");
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { and, eq, gt } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { estabelecimento, loteEstoque, produto } from "../src/db/schema";
import { autenticar, enviar } from "../src/lib/integracoes/bnafar/cliente";
import { montarDispensacao, montarEntrada, montarSaida, type ItemMovimento } from "../src/lib/integracoes/bnafar/movimentos";

const cnes = process.argv[2] ?? "7743246";
const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.cnes, cnes));
const l = await db.select({ catmat: produto.catmat, tipo: produto.tipoProduto, lote: loteEstoque.lote, validade: loteEstoque.validade, cnpj: loteEstoque.cnpjFabricante, qtd: loteEstoque.quantidade })
  .from(loteEstoque).innerJoin(produto, eq(produto.id, loteEstoque.produtoId)).where(and(eq(loteEstoque.estabelecimentoId, est.id), gt(loteEstoque.quantidade, 0)));
const itens: ItemMovimento[] = l.filter((x) => x.catmat && /^BR\d{6,8}(U\d{4})?$/.test(x.catmat) && x.cnpj?.length === 14).slice(0, 3)
  .map((x, n) => ({ codigoOrigem: `T${Date.now()}${n}`, catmat: x.catmat!, tipoProduto: x.tipo, lote: x.lote, validade: String(x.validade), cnpjFabricante: x.cnpj!, quantidade: 1 }));
const hoje = new Date().toISOString().slice(0, 10);
const id = `T${Date.now()}`;
const [u, s] = readFileSync(join(homedir(), ".bnafar-token"), "utf8").split(/\r?\n/).filter(Boolean);
const token = await autenticar("homologacao", u, s);
const envios = {
  entrada: montarEntrada(cnes, { codigoOrigem: id, cnesCnpjDistribuidor: cnes, dataEntrada: hoje, numeroDocumento: id, tipoEntrada: "E-T" }, itens),
  saida: montarSaida(cnes, { codigoOrigem: id, estabelecimentoDestino: "2438410", dataSaida: hoje, tipoSaida: "S-TR" }, itens),
  dispensacao: montarDispensacao(cnes, { codigoOrigem: id, dataDispensacao: hoje }, { cpf: "52998224725", altura: 170, peso: 70 },
    itens.map((i) => ({ ...i, cid10: "Z51.9", prescritor: { cns: "704608141532822", cpf: "52998224725", cnes } }))),
};
for (const [k, corpo] of Object.entries(envios)) {
  const r = await enviar("homologacao", token, "520547", k as "entrada", corpo);
  console.log(k, JSON.stringify({ http: r.status, resposta: r.json ?? r.texto }).slice(0, 700));
}
await pool.end();
