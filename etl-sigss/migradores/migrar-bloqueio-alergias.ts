/**
 * Aplica o bloqueio de cadastro e as alergias do SIGSS aos pacientes (extrair-bloqueio-alergias.py). Casa por CPF ou CNS; só preenche o que está vazio (não sobrescreve) e nunca inativa o paciente.
 * Tipos do SIGSS (tb_tipo_bloqueio): 0 óbito, 1 cadastro incompleto, 2 outro município, 3 falta de documentação, 4 outros motivos, 5 absenteísmo. Bloqueio sem observação ganha "Importado do SIGSS". Idempotente.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-bloqueio-alergias.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { and, eq, isNull, or } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao } from "../../sistema/src/db/schema";

const TIPO: Record<number, string> = { 0: "OBITO", 1: "CADASTRO_INCOMPLETO", 2: "OUTRO_MUNICIPIO", 3: "FALTA_DOCUMENTACAO", 4: "OUTROS_MOTIVOS", 5: "ABSENTEISMO" };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-bloqueio-alergias.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const porCpf = new Map<string, typeof cidadao.$inferSelect>(), porCns = new Map<string, typeof cidadao.$inferSelect>();
  for (const c of await db.select().from(cidadao).where(isNull(cidadao.excluidoEm))) { if (c.cpf) porCpf.set(c.cpf, c); if (c.cns) porCns.set(c.cns, c); }
  const r = { arquivo: 0, bloqueios: 0, alergias: 0, semPaciente: 0, nadaAFazer: 0 };
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { cpf: string | null; cns: string | null; bloq: number | null; obs: string | null; am: string | null; aa: string | null; ao: string | null };
    r.arquivo++;
    const c = (x.cpf && porCpf.get(x.cpf)) || (x.cns && porCns.get(x.cns));
    if (!c) { r.semPaciente++; continue; }
    const set: Partial<typeof cidadao.$inferInsert> = {};
    if (x.bloq !== null && TIPO[x.bloq] && !c.bloqueioTipo) { set.bloqueioTipo = TIPO[x.bloq]; set.bloqueioObs = (x.obs ?? "Importado do SIGSS").slice(0, 300); r.bloqueios++; }
    let al = false;
    if (x.am && !c.alergiaMedicamentos) { set.alergiaMedicamentos = x.am.slice(0, 300); al = true; }
    if (x.aa && !c.alergiaAlimentos) { set.alergiaAlimentos = x.aa.slice(0, 300); al = true; }
    if (x.ao && !c.alergiaOutros) { set.alergiaOutros = x.ao.slice(0, 300); al = true; }
    if (al) r.alergias++;
    if (!Object.keys(set).length) { r.nadaAFazer++; continue; }
    if (aplicar) await db.update(cidadao).set(set).where(and(eq(cidadao.id, c.id), or(isNull(cidadao.bloqueioTipo), isNull(cidadao.alergiaMedicamentos), isNull(cidadao.alergiaAlimentos), isNull(cidadao.alergiaOutros))));
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
