/**
 * Importa as visitas da vigilância sanitária (extrair-visa-visitas.py). Estabelecimento fiscalizado por documento válido (senão por nome + tipo), unidade por CNES (só existentes: não cria unidade),
 * agentes e executores pelo CNS (usuário com o mesmo CNS). Item sem executor usa o primeiro agente; sem nenhum, o item é contado e não entra. Visita sem estabelecimento ou unidade é contada.
 * Idempotente: mesma unidade, estabelecimento, data, hora e processo → pula. Não gera produção (BPA): é histórico.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-visa-visitas.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cnpjValido } from "../../sistema/src/lib/domain/cnpj";
import { cpfValido } from "../../sistema/src/lib/domain/cpf";
import { estabelecimento, usuario, visaEstabelecimento, visaVisita, visaVisitaItem } from "../../sistema/src/db/schema";

type L = { chave: string; cnes: string; tipoPessoa: "F" | "J"; nome: string; documento: string | null; data: string; hora: string | null; situacao: string; processo: string | null; obs: string | null; agentes: (string | null)[]; itens: { proc: string; cns: string | null; obs: string | null }[] };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-visa-visitas.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const unidade = new Map((await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)).map((e) => [e.cnes, e.id]));
  const us = new Map((await db.select({ id: usuario.id, cns: usuario.cns }).from(usuario)).filter((u) => u.cns).map((u) => [u.cns!, u.id]));
  const porDoc = new Map<string, string>(), porNome = new Map<string, string>();
  for (const e of await db.select().from(visaEstabelecimento).where(isNull(visaEstabelecimento.excluidoEm))) { if (e.documento) porDoc.set(e.documento, e.id); porNome.set(`${e.tipoPessoa}|${e.nome.toLowerCase()}`, e.id); }
  const r = { arquivo: 0, novas: 0, jaExistiam: 0, semUnidade: 0, semEstabelecimento: 0, itens: 0, itensSemExecutor: 0, itensSemProcedimento: 0 };
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as L;
    r.arquivo++;
    const unidadeId = unidade.get(x.cnes);
    if (!unidadeId) { r.semUnidade++; continue; }
    const doc = (x.documento ?? "").replace(/\D/g, ""), valido = doc.length === 14 ? cnpjValido(doc) : doc.length === 11 ? cpfValido(doc) : false;
    const estId = (valido ? porDoc.get(doc) : undefined) ?? porNome.get(`${x.tipoPessoa}|${x.nome.toLowerCase()}`);
    if (!estId) { r.semEstabelecimento++; continue; }
    const hora = x.hora ? x.hora.slice(0, 5) : null, processo = x.processo?.trim() || null;
    const [ja] = await db.select({ id: visaVisita.id }).from(visaVisita).where(and(eq(visaVisita.unidadeId, unidadeId), eq(visaVisita.estabelecimentoVisaId, estId), eq(visaVisita.data, x.data), hora ? eq(visaVisita.hora, hora) : isNull(visaVisita.hora), processo ? eq(visaVisita.processo, processo) : isNull(visaVisita.processo), isNull(visaVisita.excluidoEm))).limit(1);
    if (ja) { r.jaExistiam++; continue; }
    const agentes = x.agentes.map((c) => (c ? us.get(c) : undefined)).filter((i): i is string => !!i);
    const itens = x.itens.flatMap((i) => { if (!/^\d{10}$/.test(i.proc)) { r.itensSemProcedimento++; return []; } const ex = (i.cns ? us.get(i.cns) : undefined) ?? agentes[0]; if (!ex) { r.itensSemExecutor++; return []; } return [{ procedimento: i.proc, executorId: ex, observacao: i.obs }]; });
    r.novas++; r.itens += itens.length;
    if (!aplicar) continue;
    const situacao = x.situacao === "AGENDADA" ? "AGENDADA" : "REALIZADA";
    const [v] = await db.insert(visaVisita).values({ estabelecimentoVisaId: estId, unidadeId, data: x.data, hora, situacao, processo, observacao: x.obs, agentes }).returning({ id: visaVisita.id });
    if (itens.length) await db.insert(visaVisitaItem).values(itens.map((i) => ({ ...i, visitaId: v.id })));
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
