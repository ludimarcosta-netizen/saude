// Importa os planos de tratamento odontológico iniciados no último ano (JSONL extraído do sistema antigo fora do repositório:
// tb_odonto_planos_tratamento + tb_odonto_procedimentos_plano). Dente inválido na numeração FDI e face fora de M/D/V/L/P/O/I viram vazio;
// procedimento fora da SIGTAP carregada é mantido (é histórico; só os planos novos exigem a SIGTAP). Situações: 1 em andamento, 2 previsto, 3 finalizado, 4 cancelado, 5 abandonado.
// Idempotente por (cidadão, unidade, profissional, data de início). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-odonto-planos.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, planoOdonto, planoOdontoProcedimento, usuario } from "../../sistema/src/db/schema";
import { denteValido } from "../../sistema/src/server/odonto";

type L = { plano: string; ini: string; fim: string | null; psit: number | null; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; cnsProf?: string | null; proc: string; dente: number | null; face: string | null; prev: string | null; isit: number | null; obs: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const SIT_PLANO: Record<number, string> = { 1: "EM_ANDAMENTO", 2: "PREVISTO", 3: "FINALIZADO", 4: "CANCELADO", 5: "ABANDONADO" };
const SIT_ITEM: Record<number, string> = { 1: "EM_ANDAMENTO", 2: "PREVISTO", 3: "FINALIZADO", 4: "CANCELADO", 5: "CANCELADO" };
const dia = (s: string | null) => (s ? s.slice(0, 10) : null);

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnsProf = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login, cns: usuario.cns }).from(usuario)) { porLogin.set(u.login, u.id); if (u.cns) porCnsProf.set(u.cns, u.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const existentes = new Set((await db.select({ c: planoOdonto.cidadaoId, e: planoOdonto.estabelecimentoId, p: planoOdonto.profissionalId, i: planoOdonto.inicio }).from(planoOdonto)).map((x) => `${x.c}|${x.e}|${x.p}|${x.i}`));

  const grupos = new Map<string, { base: typeof planoOdonto.$inferInsert; itens: L[] }>();
  const r = { lidos: linhas.length, planos: 0, itens: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, jaExistiam: 0, procedimentoInvalido: 0 };
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const pid = (l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined) ?? (l.cnsProf ? porCnsProf.get(l.cnsProf) : undefined); // login do atendimento; senão o profissional do plano (CNS)
    if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    if (!/^\d{10}$/.test(l.proc)) { r.procedimentoInvalido++; continue; }
    const chave = `${cid}|${eid}|${pid}|${l.ini}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    const g = grupos.get(`${l.plano}|${chave}`) ?? { base: { cidadaoId: cid, profissionalId: pid, estabelecimentoId: eid, inicio: l.ini, fim: dia(l.fim), situacao: SIT_PLANO[l.psit ?? 1] ?? "EM_ANDAMENTO" }, itens: [] };
    g.itens.push(l); grupos.set(`${l.plano}|${chave}`, g);
  }
  for (const { base, itens } of grupos.values()) {
    const [p] = await db.insert(planoOdonto).values(base).returning({ id: planoOdonto.id });
    await db.insert(planoOdontoProcedimento).values(itens.map((i) => ({ planoId: p.id, procedimento: i.proc, dente: i.dente && denteValido(i.dente) ? i.dente : null, face: i.dente && denteValido(i.dente) && i.face && /^[MDVLPOI]$/i.test(i.face) ? i.face.toUpperCase() : null, dataPrevista: i.prev, situacao: SIT_ITEM[i.isit ?? 2] ?? "PREVISTO", observacao: i.obs?.trim().slice(0, 500) || null })));
    r.planos++; r.itens += itens.length;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
