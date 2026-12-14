/**
 * Importa os domínios do cadastro pessoal e os documentos e dados sociais dos pacientes (extrair-dados-pessoais.py). Casa por CPF ou CNS; só preenche o que está vazio; valor inválido
 * (PIS sem dígito verificador, DNV sem 11 dígitos, CBO sem 6 dígitos, UF fora do padrão, data de emissão futura ou anterior ao nascimento, código fora do catálogo) é contado e não importado.
 * A foto não é importada (fica para a importação real). Idempotente.
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-dados-pessoais.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { readFileSync } from "node:fs";
import { eq, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, dominioPessoal } from "../../sistema/src/db/schema";
import { pisValido } from "../../sistema/src/lib/domain/pis";

type L = { t: string; tipo?: string; codigo?: string; nome?: string; cpf?: string | null; cns?: string | null; rg?: string | null; oerg?: number | null; rguf?: string | null; rgdt?: string | null; pis?: string | null; dnv?: string | null; estc?: number | null; sifa?: number | null; grin?: number | null; reli?: number | null; cbo?: string | null };

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-dados-pessoais.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const linhas = readFileSync(arq, "utf8").split(/\r?\n/).filter((x) => x.startsWith("{")).map((x) => JSON.parse(x) as L);
  const doms = linhas.filter((l) => l.t === "dominio" && l.tipo && l.codigo && l.nome).map((l) => ({ tipo: l.tipo!, codigo: l.codigo!.slice(0, 10), nome: l.nome!.slice(0, 120) }));
  if (aplicar && doms.length) await db.insert(dominioPessoal).values(doms).onConflictDoNothing();
  const cat = new Set((await db.select().from(dominioPessoal)).map((d) => `${d.tipo}|${d.codigo}`)).add("");
  for (const d of doms) cat.add(`${d.tipo}|${d.codigo}`);
  const porCpf = new Map<string, typeof cidadao.$inferSelect>(), porCns = new Map<string, typeof cidadao.$inferSelect>();
  for (const c of await db.select().from(cidadao).where(isNull(cidadao.excluidoEm))) { if (c.cpf) porCpf.set(c.cpf, c); if (c.cns) porCns.set(c.cns, c); }
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const r = { dominios: doms.length, pessoas: 0, atualizadas: 0, semPaciente: 0, pisInvalido: 0, dnvInvalido: 0, cboInvalido: 0, rgDataInvalida: 0, nadaAFazer: 0 };
  for (const x of linhas.filter((l) => l.t === "pessoa")) {
    r.pessoas++;
    const c = (x.cpf && porCpf.get(x.cpf)) || (x.cns && porCns.get(x.cns));
    if (!c) { r.semPaciente++; continue; }
    const set: Partial<typeof cidadao.$inferInsert> = {};
    const poe = <K extends keyof typeof cidadao.$inferInsert>(k: K, v: (typeof cidadao.$inferInsert)[K] | null | undefined) => { if (v !== null && v !== undefined && !(c as Record<string, unknown>)[k as string]) set[k] = v; };
    poe("rg", x.rg?.slice(0, 20));
    if (x.oerg !== null && x.oerg !== undefined && cat.has(`ORGAO_EMISSOR|${x.oerg}`)) poe("rgOrgaoEmissor", String(x.oerg));
    poe("rgUf", x.rguf && /^[A-Za-z]{2}$/.test(x.rguf) ? x.rguf.toUpperCase() : null);
    if (x.rgdt) { const d = x.rgdt.slice(0, 10); if (d <= hoje && d >= c.nascimento) poe("rgEmissaoEm", d); else r.rgDataInvalida++; }
    if (x.pis) { if (pisValido(x.pis)) poe("pis", x.pis); else r.pisInvalido++; }
    if (x.dnv) { if (/^\d{11}$/.test(x.dnv)) poe("dnv", x.dnv); else r.dnvInvalido++; }
    if (x.estc !== null && x.estc !== undefined && cat.has(`ESTADO_CIVIL|${x.estc}`)) poe("estadoCivil", String(x.estc));
    if (x.sifa !== null && x.sifa !== undefined && cat.has(`SITUACAO_FAMILIAR|${x.sifa}`)) poe("situacaoFamiliar", String(x.sifa));
    if (x.grin !== null && x.grin !== undefined && cat.has(`GRAU_INSTRUCAO|${x.grin}`)) poe("grauInstrucao", String(x.grin));
    if (x.reli !== null && x.reli !== undefined && cat.has(`RELIGIAO|${x.reli}`)) poe("religiao", String(x.reli));
    if (x.cbo) { if (/^\d{6}$/.test(x.cbo)) poe("ocupacaoCbo", x.cbo); else r.cboInvalido++; }
    if (!Object.keys(set).length) { r.nadaAFazer++; continue; }
    r.atualizadas++;
    if (aplicar) await db.update(cidadao).set(set).where(eq(cidadao.id, c.id));
  }
  console.log(JSON.stringify({ aplicar, ...r }));
}
main().finally(() => pool.end());
