// Carrega no livro-razão `producao_ambulatorial` a produção do sistema antigo (JSONL de scripts/legado/extrair-producao.py, fora do repositório).
// Fontes: consulta/agenda, procedimentos realizados, odontologia e exames (CNES do prestador), com a competência de apresentação do antigo.
// Idempotente: a chave `LEG:<fonte>:<id>` não duplica.
// REGRA DE CORTE (evita faturar o mesmo ato duas vezes): só entra produção com data ANTERIOR à data de corte, que é o dia da virada
// para o sistema novo. Dali em diante a produção nasce no sistema novo (atendimento, exame, dose, procedimento). Agendamentos e exames
// futuros do antigo (ainda não realizados) nunca entram.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-producao.ts <arquivo.jsonl> <corte AAAA-MM-DD>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";
import { registrarProducao, type NovaProducao } from "../../sistema/src/server/producao";

type L = { fonte: string; chave: string; cnes: string | null; data: string | null; ca: string | null; cpf: string | null; cns: string | null; cnsProf: string | null; cbo: string | null; proc: string | null };
const [arquivo, corte] = process.argv.slice(2);
if (!arquivo || !/^\d{4}-\d{2}-\d{2}$/.test(corte ?? "")) throw new Error("uso: migrar-producao.ts <arquivo.jsonl> <corte AAAA-MM-DD> (só entra produção com data anterior ao corte)");

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnsProf = new Map<string, { id: string; cbo: string | null }>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, cns: usuario.cns, cbo: usuario.cbo }).from(usuario)) if (u.cns) porCnsProf.set(u.cns, { id: u.id, cbo: u.cbo });
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const r = { lidos: linhas.length, depoisDoCorte: 0, gravados: 0, jaExistiam: 0, semUnidade: 0, invalidos: 0, semPaciente: 0, semCbo: 0 };
  const lote: NovaProducao[] = [];
  for (const l of linhas) {
    if (l.data && l.data.slice(0, 10) >= corte) { r.depoisDoCorte++; continue; }
    const est = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!est) { r.semUnidade++; continue; }
    if (!l.proc || !/^\d{10}$/.test(l.proc) || !l.data || !/^\d{6}$/.test(l.ca ?? "")) { r.invalidos++; continue; }
    const cid = (l.cns && porCns.get(l.cns)) || (l.cpf && porCpf.get(l.cpf)) || null;
    if (!cid) r.semPaciente++;
    // O CBO do antigo às vezes é lixo (ex.: "I3638"); nesse caso vale o CBO atual do profissional, se houver.
    const prof = l.cnsProf ? porCnsProf.get(l.cnsProf) : undefined;
    const cbo = l.cbo && /^\d{6}$/.test(l.cbo) ? l.cbo : (prof?.cbo ?? null);
    if (!cbo) r.semCbo++;
    lote.push({
      chave: `LEG:${l.fonte}:${l.chave}`, estabelecimentoId: est, cidadaoId: cid, profissionalId: prof?.id ?? null,
      cnsProfissional: l.cnsProf, cbo, data: l.data.slice(0, 10), procedimento: l.proc, origem: l.fonte, competenciaApresentacao: l.ca!,
    });
  }
  r.gravados = await registrarProducao(db, lote);
  r.jaExistiam = lote.length - r.gravados;
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
