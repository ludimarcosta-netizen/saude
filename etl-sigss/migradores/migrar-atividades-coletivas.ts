// Importa os procedimentos coletivos do sistema antigo (JSONL de scripts/legado/extrair-atividades-coletivas.py).
// Unidade por CNES, profissional pelo CNS, participante por CPF/CNS. Idempotente: a chave do SIGSS fica em legado_chave.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-atividades-coletivas.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { atividadeColetiva, atividadeColetivaParticipante, cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";
import { isNotNull } from "drizzle-orm";

type Part = { cpf: string | null; cns: string | null; peso: string | null; altura: string | null; alt: string | null; fumo: string | null; aband: string | null; sessao: string | null };
type L = { chave: string; data: string; qtde: number | null; idade: string | null; obs: string | null; agravos: string; cnes: string; proc: string; cnsProf: string | null; cbo: string | null; apoio: (string | null)[]; part: Part[]; pse: Record<string, unknown> | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const t = (v: unknown) => v === "t" || v === true;
const num = (v: string | null, max: number) => { const n = v == null ? NaN : Number(String(v).replace(",", ".")); return Number.isFinite(n) && n > 0 && n < max ? n : null; };
const PREFIXOS = ["ppse_publico_", "ppse_pratica_", "ppse_reuniao_", "ppse_acoes_", "ppse_praticas_", "ppse_pse_", "ppse_outro_"];

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porCnsProf = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, cns: usuario.cns }).from(usuario)) if (u.cns) porCnsProf.set(u.cns, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const jaTem = new Set((await db.select({ k: atividadeColetiva.legadoChave }).from(atividadeColetiva).where(isNotNull(atividadeColetiva.legadoChave))).map((x) => x.k!));
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semUnidade: 0, semProfissional: 0, semProcedimento: 0, participantes: 0, participantesSemCadastro: 0, pse: 0 };
  for (let i = 0; i < linhas.length; i += 400) {
    const lote = linhas.slice(i, i + 400).filter((l) => {
      if (jaTem.has(l.chave)) { r.jaExistiam++; return false; }
      if (!porCnes.get(l.cnes)) { r.semUnidade++; return false; }
      if (!(l.cnsProf && porCnsProf.get(l.cnsProf))) { r.semProfissional++; return false; }
      if (!/^\d{10}$/.test(l.proc ?? "")) { r.semProcedimento++; return false; }
      return true;
    });
    if (!lote.length) continue;
    const valores = lote.map((l) => {
      const prof = porCnsProf.get(l.cnsProf!)!;
      const apoio = [...new Set(l.apoio.map((c) => (c ? porCnsProf.get(c) : undefined)).filter((x): x is string => !!x && x !== prof))];
      const p = l.pse;
      const marcadores = p ? Object.entries(p).filter(([k, v]) => PREFIXOS.some((x) => k.startsWith(x)) && t(v)).map(([k]) => k.replace(/^ppse_/, "")) : [];
      const hh = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : undefined);
      const pse = p ? { inep: typeof p.ppse_num_inep === "string" && /^\d{8}$/.test(p.ppse_num_inep) ? p.ppse_num_inep : undefined, turno: [1, 2, 3].includes(Number(p.ppse_turno)) ? Number(p.ppse_turno) : undefined, horaInicio: hh(p.ppse_hora_inicio), horaFim: hh(p.ppse_hora_fim), avaliacoesAlteradas: Number.isInteger(p.ppse_qtde_aval_alterada) ? (p.ppse_qtde_aval_alterada as number) : undefined, marcadores } : null;
      if (pse) r.pse++;
      return {
        estabelecimentoId: porCnes.get(l.cnes)!, registradoPorId: prof, profissionalId: prof, profissionaisApoio: apoio, data: l.data, competencia: l.data.slice(0, 7).replace("-", ""), procedimento: l.proc,
        cbo: l.cbo && /^\d{6}$/.test(l.cbo) ? l.cbo : null, quantidade: Math.max(1, l.qtde ?? l.part.length ?? 1), faixaIdade: l.idade?.slice(0, 40) ?? null, agravos: l.agravos ? l.agravos.split(",").filter(Boolean) : [],
        observacao: l.obs?.slice(0, 500) ?? null, pse, legadoChave: l.chave,
      };
    });
    const ids = await db.insert(atividadeColetiva).values(valores).returning({ id: atividadeColetiva.id, k: atividadeColetiva.legadoChave });
    const idPor = new Map(ids.map((x) => [x.k!, x.id]));
    r.importados += ids.length;
    const parts: (typeof atividadeColetivaParticipante.$inferInsert)[] = [];
    for (const l of lote) {
      const atividadeId = idPor.get(l.chave)!, vistos = new Set<string>();
      for (const x of l.part) {
        const cid = (x.cpf && porCpf.get(x.cpf)) || (x.cns && porCns.get(x.cns));
        if (!cid) { r.participantesSemCadastro++; continue; }
        if (vistos.has(cid)) continue;
        vistos.add(cid);
        const peso = num(x.peso, 500), altura = num(x.altura, 260);
        parts.push({ atividadeId, cidadaoId: cid, pesoKg: peso?.toFixed(2) ?? null, alturaCm: altura ? (altura < 3 ? altura * 100 : altura).toFixed(1) : null, avaliacaoAlterada: t(x.alt), cessouFumo: t(x.fumo), abandonouGrupo: t(x.aband), sessao: x.sessao?.slice(0, 20) ?? null });
      }
    }
    for (let j = 0; j < parts.length; j += 2000) { await db.insert(atividadeColetivaParticipante).values(parts.slice(j, j + 2000)); }
    r.participantes += parts.length;
  }
  console.log(JSON.stringify(r));
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
