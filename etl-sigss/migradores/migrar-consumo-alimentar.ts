/**
 * Importa as fichas de marcadores de consumo alimentar do SIGSS (extrair-consumo-alimentar.py). Paciente por CPF/CNS, unidade por CNES, profissional pelo CNS (usuário com o mesmo CNS).
 * A faixa vem da idade do paciente na data da ficha e as respostas, do bloco correspondente do SIGSS (os valores já estão no domínio do PEC). Ficha cujas respostas não passam na
 * validação do PEC (alguma pergunta sem resposta, por exemplo) NÃO é importada: nada é completado. Idempotente: uma ficha por paciente e dia.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-consumo-alimentar.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, consumoAlimentar, estabelecimento, usuario } from "../../sistema/src/db/schema";
import { faixaPorIdade, validarRespostas, type Faixa, type RespostaFicha } from "../../sistema/src/lib/integracoes/esus/consumo-alimentar";

type F = Record<string, number | string | null>;
const M6 = ["leite_peito", "mingau", "agua_cha", "leite_vaca", "formula_infantil", "suco_fruta", "fruta", "comida_sal", "outros"];
const M23 = ["leite_peito", "fruta", "fruta_qtd", "comida_sal", "comida_sal_qtd", "comida_sal_form", "leite_outro", "mingau_leite", "iogurte", "legumes", "veg_fru_fol_ver", "verdura_folha", "carne_ovo", "figado", "feijao", "arroz_batata", "hambur_embutido", "bebida_adocada", "macarrao_inst", "doce_guloseimas"];
const M2 = ["feijao", "frutas_frescas", "verduras_legumes", "hambur_embutido", "bebida_adocada", "macarrao_instant", "doce_guloseimas"];
const REF = ["cafe_manha", "lanche_manha", "almoco", "lanche_tarde", "jantar", "ceia"];

function respostas(faixa: Faixa, f: F): RespostaFicha[] {
  const n = (k: string) => (f[k] === null || f[k] === undefined ? undefined : Number(f[k]));
  const out: RespostaFicha[] = [];
  if (faixa === "MENOR_6M") M6.forEach((c, i) => { const v = n(`fica_6meses_${c}`); if (v !== undefined) out.push({ pergunta: i, resposta: v }); });
  else if (faixa === "DE_6_A_23M") M23.forEach((c, i) => { const v = n(`fica_6a23meses_${c}`); if (v !== undefined) out.push({ pergunta: i, resposta: v }); });
  else {
    const tv = n("fica_2anos_refeicao_comp_tv"); if (tv !== undefined) out.push({ pergunta: 0, resposta: tv });
    const refs = REF.flatMap((c, i) => (f[`fica_2anos_ref_${c}`] === "t" ? [i] : []));
    if (refs.length) out.push({ pergunta: 1, multipla: refs });
    M2.forEach((c, i) => { const v = n(`fica_2anos_${c}`); if (v !== undefined) out.push({ pergunta: i + 2, resposta: v }); });
  }
  return out;
}

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-consumo-alimentar.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const cids = new Map<string, { id: string; nasc: string }>(), porCns = new Map<string, { id: string; nasc: string }>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns, nasc: cidadao.nascimento }).from(cidadao).where(isNull(cidadao.excluidoEm))) { if (c.cpf) cids.set(c.cpf, { id: c.id, nasc: c.nasc }); if (c.cns) porCns.set(c.cns, { id: c.id, nasc: c.nasc }); }
  const est = new Map((await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)).map((e) => [e.cnes, e.id]));
  const us = new Map((await db.select({ id: usuario.id, cns: usuario.cns }).from(usuario)).filter((u) => u.cns).map((u) => [u.cns!, u.id]));
  const ja = new Set((await db.select({ c: consumoAlimentar.cidadaoId, d: consumoAlimentar.data }).from(consumoAlimentar).where(isNull(consumoAlimentar.excluidoEm))).map((x) => `${x.c}|${x.d}`));
  const r = { arquivo: 0, novas: 0, jaExistiam: 0, semPaciente: 0, semUnidade: 0, semProfissional: 0, respostasInvalidas: 0, semData: 0 };
  const lote: (typeof consumoAlimentar.$inferInsert)[] = [];
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { f: F; cpf: string | null; cns: string | null; cnes: string | null; cnsProf: string | null };
    r.arquivo++;
    const data = typeof x.f.fica_data === "string" ? x.f.fica_data.slice(0, 10) : null;
    if (!data) { r.semData++; continue; }
    const c = (x.cpf && cids.get(x.cpf)) || (x.cns && porCns.get(x.cns));
    if (!c) { r.semPaciente++; continue; }
    const e = x.cnes ? est.get(x.cnes) : undefined;
    if (!e) { r.semUnidade++; continue; }
    const p = x.cnsProf ? us.get(x.cnsProf) : undefined;
    if (!p) { r.semProfissional++; continue; }
    if (ja.has(`${c.id}|${data}`)) { r.jaExistiam++; continue; }
    let faixa: Faixa;
    try { faixa = faixaPorIdade(c.nasc, data); } catch { r.respostasInvalidas++; continue; }
    const resp = respostas(faixa, x.f);
    if (validarRespostas(faixa, resp).length) { r.respostasInvalidas++; continue; }
    ja.add(`${c.id}|${data}`);
    r.novas++;
    lote.push({ cidadaoId: c.id, estabelecimentoId: e, profissionalId: p, data, faixa, localAtendimento: 1, respostas: resp });
  }
  if (aplicar) for (let i = 0; i < lote.length; i += 500) await db.insert(consumoAlimentar).values(lote.slice(i, i + 500));
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
