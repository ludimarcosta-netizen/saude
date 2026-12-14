/**
 * Importa o número do prontuário por unidade (extrair-prontuarios.py). Paciente por CPF/CNS, unidade por CNES (só existentes). Um número por paciente e unidade (vale o primeiro do arquivo) e o
 * número não repete na unidade: conflitos são contados, não importados. Número fora do formato (dígitos e hífen, até 15) também. Idempotente.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-prontuarios.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, prontuarioNumero } from "../../sistema/src/db/schema";

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-prontuarios.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao).where(isNull(cidadao.excluidoEm))) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const porPaciente = new Set<string>(), porNumero = new Map<string, string>();
  for (const x of await db.select().from(prontuarioNumero).where(isNull(prontuarioNumero.excluidoEm))) { porPaciente.add(`${x.cidadaoId}|${x.estabelecimentoId}`); porNumero.set(`${x.estabelecimentoId}|${x.numero}`, x.cidadaoId); }
  const r = { arquivo: 0, novos: 0, jaExistiam: 0, semPaciente: 0, semUnidade: 0, formatoInvalido: 0, numeroDeOutroPaciente: 0, pacienteComOutroNumero: 0 };
  const lote: (typeof prontuarioNumero.$inferInsert)[] = [];
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{"))) {
    const x = JSON.parse(l) as { cpf: string | null; cns: string | null; cnes: string | null; numero: string };
    r.arquivo++;
    const cid = (x.cpf && porCpf.get(x.cpf)) || (x.cns && porCns.get(x.cns));
    if (!cid) { r.semPaciente++; continue; }
    const est = x.cnes ? porCnes.get(x.cnes) : undefined;
    if (!est) { r.semUnidade++; continue; }
    if (!/^\d[\d-]{0,14}$/.test(x.numero)) { r.formatoInvalido++; continue; }
    const dono = porNumero.get(`${est}|${x.numero}`);
    if (dono) { if (dono === cid) r.jaExistiam++; else r.numeroDeOutroPaciente++; continue; }
    if (porPaciente.has(`${cid}|${est}`)) { r.pacienteComOutroNumero++; continue; }
    porPaciente.add(`${cid}|${est}`); porNumero.set(`${est}|${x.numero}`, cid);
    r.novos++;
    lote.push({ cidadaoId: cid, estabelecimentoId: est, numero: x.numero });
  }
  if (aplicar) for (let i = 0; i < lote.length; i += 1000) await db.insert(prontuarioNumero).values(lote.slice(i, i + 1000));
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
