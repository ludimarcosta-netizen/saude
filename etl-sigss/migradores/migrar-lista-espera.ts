// Importa a Lista de Espera do SIGSS (JSONL de scripts/legado/extrair-lista-espera.py, fora do repositório).
// Liga o paciente por CPF/CNS e a unidade pela última unidade em que ele foi atendido (sem atendimento, usa a da chegada na triagem e, por fim, a unidade mais movimentada).
// Situação: ESP/SOL/AUR → aguardando (ESP), AGD → agendado, FIN → finalizado. Idempotente pela marca [SIGSS lies N] na observação.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-lista-espera.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { desc, like } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { atendimento, chegadaTriagem, cidadao, listaEspera, usuario } from "../../sistema/src/db/schema";

type L = { chave: number; tipo: string | null; situacao: string | null; gravidade: number | null; entrada: string | null; data: string | null; provavel: string | null; obs: string | null; justificativa: string | null; atendimentoEm: string | null; obsAtendimento: string | null; cbo: string | null; cboNome: string | null; cpf: string | null; cns: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const SIT: Record<string, string> = { ESP: "ESP", SOL: "ESP", AUR: "ESP", AGD: "AGD", FIN: "FIN" };
async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  const unidadePor = new Map<string, string>();
  for (const a of await db.select({ c: atendimento.cidadaoId, e: atendimento.estabelecimentoId }).from(atendimento).orderBy(desc(atendimento.criadoEm))) if (!unidadePor.has(a.c)) unidadePor.set(a.c, a.e);
  for (const a of await db.select({ c: chegadaTriagem.cidadaoId, e: chegadaTriagem.estabelecimentoId }).from(chegadaTriagem).orderBy(desc(chegadaTriagem.chegouEm))) if (!unidadePor.has(a.c)) unidadePor.set(a.c, a.e);
  // último recurso: a unidade com mais atendimentos (a lista de espera é do município; sem vínculo do paciente com unidade, não se perde o registro)
  const contagem = new Map<string, number>();
  for (const e of unidadePor.values()) contagem.set(e, (contagem.get(e) ?? 0) + 1);
  const maisMovimentada = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const [resp] = await db.select({ id: usuario.id }).from(usuario).limit(1);
  const jaTem = new Set((await db.select({ o: listaEspera.observacao }).from(listaEspera).where(like(listaEspera.observacao, "%[SIGSS lies %"))).map((x) => /\[SIGSS lies (\d+)\]/.exec(x.o ?? "")?.[1]));
  const r = { linhas: linhas.length, importadas: 0, semCidadao: 0, semUnidade: 0, jaExistiam: 0, tipoOutro: 0 };
  const lote: (typeof listaEspera.$inferInsert)[] = [];
  for (const l of linhas) {
    if (jaTem.has(String(l.chave))) { r.jaExistiam++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semCidadao++; continue; }
    const est = unidadePor.get(cid) ?? maisMovimentada;
    if (!est) { r.semUnidade++; continue; }
    const tipo = ["ENC", "EXA", "APA"].includes(l.tipo ?? "") ? l.tipo! : "ENC";
    if (tipo !== l.tipo) r.tipoOutro++;
    const entrada = new Date(l.entrada ?? l.data ?? Date.now());
    const sit = SIT[l.situacao ?? ""] ?? "ESP";
    lote.push({ cidadaoId: cid, estabelecimentoId: est, registradoPorId: resp.id, tipo, situacao: sit, gravidade: Math.min(5, Math.max(1, l.gravidade ?? 1)),
      cbo: l.cbo && /^\d{6}$/.test(l.cbo) ? l.cbo : null, cboNome: l.cboNome, dataProvavel: l.provavel ? l.provavel.slice(0, 10) : null, justificativa: l.justificativa,
      observacao: `${l.obs ?? ""}${l.obs ? " " : ""}[SIGSS lies ${l.chave}]`,
      motivoEncerramento: sit === "FIN" ? "Finalizado no SIGSS" : null, justificativaEncerramento: sit === "FIN" ? l.obsAtendimento : null, encerradoEm: sit === "FIN" && l.atendimentoEm ? new Date(l.atendimentoEm) : null,
      criadoEm: Number.isNaN(entrada.getTime()) ? new Date() : entrada });
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(listaEspera).values(lote.slice(i, i + 500));
  r.importadas = lote.length;
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
