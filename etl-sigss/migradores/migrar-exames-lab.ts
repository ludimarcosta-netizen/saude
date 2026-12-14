/**
 * Importa exames de laboratório com as linhas estruturadas do laudo (extrair-exames-lab.py). Paciente por CPF/CNS, unidade por CNES, solicitante pelo CNS do profissional (usuário com o mesmo CNS),
 * procedimento pela SIGTAP carregada. Chave do exame = paciente + unidade + procedimento + DIA do pedido (o horário do importador anterior não é reproduzível): se há exatamente um exame
 * existente na chave e um só no arquivo, e ele ainda não tem linhas, só completa as linhas; se não existe, cria (com resultado quando há linhas); chave repetida é contada e não importada. Idempotente. `alterado` fica nulo (o SIGSS não guarda a decisão e a referência é texto livre).
 * Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-exames-lab.ts <arquivo.jsonl> [--aplicar]   (sem --aplicar só mostra o que faria)
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, exameLab, exameLabLinha, sigtapProcedimento, usuario } from "../../sistema/src/db/schema";

type Li = { ordem: number; campo: string; identacao: number; negrito: boolean; valor: string | null; unidade: string | null; ref: string | null };
type L = { id: string; crit?: number | null; metodo?: string | null; cad: string | null; data: string; hora: string | null; cnes: string | null; cpf: string | null; cns: string | null; cnsProf: string | null; proc: string; real: string | null; rhora: string | null; obs: string | null; linhas: Li[] };
const CRITICIDADE: Record<number, string> = { 2: "GESTANTE", 3: "URGENCIA" }; // 1 (normal) é o padrão
const instante = (d: string, h: string | null) => new Date(`${d}T${(h ?? "00:00:00").slice(0, 8)}-03:00`);
const dia = (t: Date) => new Date(t.getTime() - 3 * 3600000).toISOString().slice(0, 10);
/** Instante do pedido: o cadastro do exame (horário de Brasília, sem fuso no SIGSS); sem ele, a data prevista. */
const pedido = (l: { cad: string | null; data: string; hora: string | null }) => (l.cad ? new Date(`${l.cad.replace(" ", "T").slice(0, 19)}-03:00`) : instante(l.data, l.hora));

async function main() {
  const [arq, ...flags] = process.argv.slice(2);
  if (!arq) throw new Error("Uso: migrar-exames-lab.ts <arquivo.jsonl> [--aplicar]");
  const aplicar = flags.includes("--aplicar");
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnsProf = new Map<string, string>(), porCnes = new Map<string, string>(), nomes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, cns: usuario.cns }).from(usuario)) if (u.cns) porCnsProf.set(u.cns, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  for (const p of await db.select({ codigo: sigtapProcedimento.codigo, nome: sigtapProcedimento.nome }).from(sigtapProcedimento)) nomes.set(p.codigo, p.nome);
  const existentes = new Map<string, string[]>();
  for (const x of await db.select({ id: exameLab.id, c: exameLab.cidadaoId, e: exameLab.estabelecimentoId, p: exameLab.procedimento, t: exameLab.criadoEm }).from(exameLab)) { const k = `${x.c}|${x.e}|${x.p}|${dia(x.t)}`; existentes.set(k, [...(existentes.get(k) ?? []), x.id]); }
  const comLinhas = new Set((await db.selectDistinct({ id: exameLabLinha.exameId }).from(exameLabLinha)).map((x) => x.id));

  const r = { lidos: 0, novos: 0, linhasCompletadas: 0, jaCompletos: 0, repetidosNoArquivo: 0, ambiguos: 0, semPaciente: 0, semSolicitante: 0, semUnidade: 0, procedimentoForaDaSigtap: 0, linhas: 0 };
  let exames: (typeof exameLab.$inferInsert)[] = [], linhas: (typeof exameLabLinha.$inferInsert)[] = [];
  const vistos = new Set<string>(), metodos: { id: string; m: string }[] = [], criticos: { id: string; c: string }[] = []; // métodos dos exames já existentes (só preenche o que está vazio)
  const descarregar = async () => {
    if (aplicar) {
      for (let i = 0; i < exames.length; i += 1000) await db.insert(exameLab).values(exames.slice(i, i + 1000));
      for (let i = 0; i < linhas.length; i += 5000) await db.insert(exameLabLinha).values(linhas.slice(i, i + 5000));
    }
    exames = []; linhas = [];
  };
  const rl = createInterface({ input: createReadStream(arq, { encoding: "utf8" }), crlfDelay: Infinity });
  for await (const bruta of rl) {
    if (!bruta.startsWith("{")) continue;
    const l = JSON.parse(bruta.replaceAll("\\\\", "\\")) as L;
    r.lidos++;
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    const criadoEm = pedido(l), chave = `${cid}|${eid}|${l.proc}|${dia(criadoEm)}`;
    if (vistos.has(chave)) { r.repetidosNoArquivo++; continue; }
    vistos.add(chave);
    const linhasOk = (l.linhas ?? []).filter((x) => x.campo?.trim());
    const ex = existentes.get(chave);
    if (ex && ex.length > 1) { r.ambiguos++; continue; }
    const exId = ex?.[0];
    const novasLinhas = (id: string) => linhasOk.map((x, i) => ({ exameId: id, ordem: i + 1, campo: x.campo.trim().slice(0, 200), identacao: Math.max(0, x.identacao | 0), negrito: !!x.negrito, valor: x.valor?.slice(0, 2000) ?? null, unidade: x.unidade?.slice(0, 60) ?? null, referencia: x.ref?.slice(0, 500) ?? null, alterado: null }));
    if (exId) {
      if (l.metodo) metodos.push({ id: exId, m: l.metodo.slice(0, 100) });
      if (l.crit && CRITICIDADE[l.crit]) criticos.push({ id: exId, c: CRITICIDADE[l.crit] });
      if (comLinhas.has(exId) || !linhasOk.length) { r.jaCompletos++; continue; }
      r.linhasCompletadas++; r.linhas += linhasOk.length;
      linhas.push(...novasLinhas(exId));
    } else {
      const pid = l.cnsProf ? porCnsProf.get(l.cnsProf) : undefined;
      if (!pid) { r.semSolicitante++; continue; }
      const nome = nomes.get(l.proc);
      if (!nome) { r.procedimentoForaDaSigtap++; continue; }
      const id = randomUUID(), temResultado = !!l.real && linhasOk.some((x) => x.valor), quando = l.real ? instante(l.real, l.rhora) : null;
      const texto = [linhasOk.filter((x) => x.valor).map((x) => `${x.campo.trim()}: ${x.valor}${x.unidade ? ` ${x.unidade}` : ""}`).join("\n"), l.obs?.trim()].filter(Boolean).join("\n").trim();
      exames.push({ id, cidadaoId: cid, estabelecimentoId: eid, solicitanteId: pid, procedimento: l.proc, nomeExame: nome, criadoEm, atualizadoEm: criadoEm,
        ...(l.metodo ? { metodo: l.metodo.slice(0, 100) } : {}), ...(l.crit && CRITICIDADE[l.crit] ? { criticidade: CRITICIDADE[l.crit] } : {}), ...(temResultado ? { status: "RESULTADO", coletadoEm: quando, resultado: texto.slice(0, 5000), resultadoEm: quando } : {}) });
      r.novos++; r.linhas += linhasOk.length;
      linhas.push(...novasLinhas(id));
    }
    if (exames.length >= 2000 || linhas.length >= 10000) await descarregar();
  }
  await descarregar();
  if (aplicar) for (let i = 0; i < metodos.length; i += 5000) { const c = metodos.slice(i, i + 5000); await db.execute(sql`update exame_lab set metodo = v.m from jsonb_to_recordset(${JSON.stringify(c)}::jsonb) as v(id uuid, m text) where exame_lab.id = v.id and exame_lab.metodo is null`); }
  if (aplicar) for (let i = 0; i < criticos.length; i += 5000) { const c = criticos.slice(i, i + 5000); await db.execute(sql`update exame_lab set criticidade = v.c from jsonb_to_recordset(${JSON.stringify(c)}::jsonb) as v(id uuid, c text) where exame_lab.id = v.id and exame_lab.criticidade = 'NORMAL'`); }
  console.log(JSON.stringify({ aplicar, ...r, metodosDeExamesExistentes: metodos.length, criticidadeDeExamesExistentes: criticos.length }));
}
main().finally(() => pool.end());
