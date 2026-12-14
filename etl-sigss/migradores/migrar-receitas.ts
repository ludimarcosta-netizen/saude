// Importa as receitas do último ano (JSONL extraído do sistema antigo fora do repositório: tb_receituario_atendimentos
// + tb_medicamentos_receitados). Liga cada receita ao atendimento migrado por (cidadão, profissional, unidade, data/hora);
// receita sem atendimento correspondente não é importada. Medicamento vira texto livre (sem vínculo ao estoque).
// Idempotente: atendimento que já tem receita é pulado. Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-receitas.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { atendimento, cidadao, estabelecimento, receita, receitaItem, usuario } from "../../sistema/src/db/schema";

type L = { atco: string; num: number | null; data: string; val: number | null; cont: boolean; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; med: string; conc: string | null; pos: string | null; qtd: number | null; ts: string };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`).getTime();

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const atends = new Map<string, { id: string; c: string; p: string; e: string }>();
  for (const a of await db.select({ id: atendimento.id, c: atendimento.cidadaoId, p: atendimento.profissionalId, e: atendimento.estabelecimentoId, t: atendimento.criadoEm }).from(atendimento)) atends.set(`${a.c}|${a.p}|${a.e}|${a.t.getTime()}`, a);
  const jaTem = new Set((await db.select({ a: receita.atendimentoId }).from(receita)).map((x) => x.a).filter(Boolean));

  const grupos = new Map<string, { at: { id: string; c: string; p: string; e: string }; l: L[] }>();
  const r = { linhas: linhas.length, receitas: 0, itens: 0, semAtendimento: 0, jaExistiam: 0 };
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    const at = cid && pid && eid ? atends.get(`${cid}|${pid}|${eid}|${instante(l.ts)}`) : undefined;
    if (!at) { r.semAtendimento++; continue; }
    if (jaTem.has(at.id)) { r.jaExistiam++; continue; }
    const k = `${l.atco}|${l.num ?? 0}`;
    const g = grupos.get(k) ?? { at, l: [] };
    g.l.push(l); grupos.set(k, g);
  }
  for (const { at, l } of grupos.values()) {
    const [rc] = await db.insert(receita).values({ cidadaoId: at.c, profissionalId: at.p, estabelecimentoId: at.e, atendimentoId: at.id, emitidaEm: l[0].data, validadeDias: l[0].val && l[0].val > 0 ? l[0].val : 30, usoContinuo: l[0].cont }).returning({ id: receita.id });
    await db.insert(receitaItem).values(l.map((x) => ({ receitaId: rc.id, medicamento: x.med.trim().slice(0, 200), concentracao: x.conc?.trim() || null, posologia: x.pos?.trim() || "Conforme orientação", quantidade: x.qtd && x.qtd > 0 ? x.qtd : 1 })));
    r.receitas++; r.itens += l.length;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
