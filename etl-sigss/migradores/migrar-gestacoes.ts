// Importa as gestações do sistema antigo (JSONL de scripts/legado/extrair-gestacoes.py, fora do repositório).
// Liga a gestante por CPF/CNS e a unidade pela última unidade em que ela foi atendida (sem atendimento migrado, a gestação é pulada).
// Mapeia risco (1 habitual, 2 intermediário, 3 alto), antecedentes e fatores de risco do último acompanhamento. Idempotente por (paciente, DUM).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-gestacoes.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { desc, eq } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { atendimento, cidadao, gestacao } from "../../sistema/src/db/schema";

type L = Record<string, string | number | boolean | null> & { chave: number; ativa: boolean; dum: string; dpp: string; desfechoEm: string | null; cpf: string | null; cns: string | null; risco: string | null; tipoParto: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const AC: [string, string][] = [["cardiopatia", "CARDIOPATIA"], ["diabetes", "DIABETES"], ["doemental", "DOENCA_MENTAL"], ["eclampsia", "ECLAMPSIA"], ["hipertensao", "HIPERTENSAO"], ["preeclam", "PRE_ECLAMPSIA"], ["trombo", "TROMBOEMBOLISMO"]];
const GA: [string, string][] = [["alcool", "ALCOOL"], ["cigarros", "CIGARRO"], ["drogas", "DROGAS"], ["viodomes", "VIOLENCIA_DOMESTICA"], ["cardiopatia", "CARDIOPATIA"], ["diages", "DIABETES_GESTACIONAL"], ["eclampsia", "ECLAMPSIA"], ["hipertensao", "HIPERTENSAO"], ["preeclampsia", "PRE_ECLAMPSIA"], ["hiv", "HIV"], ["ciur", "CIUR"], ["isoimuno", "ISOIMUNIZACAO"], ["olipoli", "OLIGO_POLIDRAMNIO"], ["incontinencia", "INCONTINENCIA_CERVICAL"], ["infecurina", "INFECCAO_URINARIA"], ["posdatismo", "POSDATISMO"], ["rotura", "ROTURA_MEMBRANAS"], ["partoprematuro", "PARTO_PREMATURO"], ["usoinsulina", "USO_INSULINA"]];
const marcado = (v: unknown) => v === "t" || v === "true" || v === "1" || v === 1 || v === true;
const RISCO: Record<string, string> = { "1": "HABITUAL", "2": "INTERMEDIARIO", "3": "ALTO" };
const dia = (d: string) => d.slice(0, 10);

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  const unidadePor = new Map<string, string>();
  for (const a of await db.select({ c: atendimento.cidadaoId, e: atendimento.estabelecimentoId }).from(atendimento).orderBy(desc(atendimento.criadoEm))) if (!unidadePor.has(a.c)) unidadePor.set(a.c, a.e);
  const jaTem = new Set((await db.select({ c: gestacao.cidadaoId, d: gestacao.dum }).from(gestacao)).map((x) => `${x.c}|${x.d}`));
  const ativasDe = new Set((await db.select({ c: gestacao.cidadaoId }).from(gestacao).where(eq(gestacao.status, "ATIVA"))).map((x) => x.c));
  const r = { linhas: linhas.length, importadas: 0, semCidadao: 0, semUnidade: 0, jaExistiam: 0, ativaDuplicada: 0, inativasSemDesfecho: 0, ativasAntigas: 0 };
  const limite = new Date(Date.now() - 300 * 86400000).toISOString().slice(0, 10); // ativa com DUM de mais de 300 dias é cadastro esquecido: não entra como gestante ativa
  // ativas mais recentes primeiro, para a DUM mais nova ficar como a ativa quando a paciente tem mais de uma
  for (const l of [...linhas].sort((a, b) => b.dum.localeCompare(a.dum))) {
    if (!l.ativa && !l.desfechoEm) { r.inativasSemDesfecho++; continue; }
    if (l.ativa && dia(l.dum) < limite) { r.ativasAntigas++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semCidadao++; continue; }
    const est = unidadePor.get(cid);
    if (!est) { r.semUnidade++; continue; }
    if (jaTem.has(`${cid}|${dia(l.dum)}`)) { r.jaExistiam++; continue; }
    const ativa = l.ativa && !ativasDe.has(cid);
    if (l.ativa && !ativa) { r.ativaDuplicada++; continue; }
    const desfecho = ativa ? null : l.tipoParto === "1" ? "PARTO_VAGINAL" : l.tipoParto === "2" ? "PARTO_CESAREO" : "OUTRO";
    await db.insert(gestacao).values({
      cidadaoId: cid, estabelecimentoId: est, dum: dia(l.dum), dpp: dia(l.dpp), risco: RISCO[String(l.risco)] ?? "HABITUAL", status: ativa ? "ATIVA" : "FINALIZADA",
      gestacoesPrevias: Number(l.previas ?? 0), partosVaginais: Number(l.vaginais ?? 0), cesareas: Number(l.cesareas ?? 0), abortos: Number(l.abortos ?? 0),
      desfecho, desfechoEm: ativa ? null : l.desfechoEm ? dia(l.desfechoEm) : null,
      antecedentes: AC.filter(([k]) => marcado(l[`ac_${k}`])).map(([, v]) => v), fatoresRisco: GA.filter(([k]) => marcado(l[`ga_${k}`])).map(([, v]) => v),
      observacao: `Importada do SIGSS (gestação ${l.chave})`,
    });
    jaTem.add(`${cid}|${dia(l.dum)}`); if (ativa) ativasDe.add(cid);
    r.importadas++;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
