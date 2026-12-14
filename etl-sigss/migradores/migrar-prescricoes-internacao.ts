// Importa as prescrições de medicamento de INTERNAÇÃO do último ano (JSONL extraído do sistema antigo fora do repositório:
// tb_hosp_prescricao_medica ligada à tb_hosp_internacao) para `prescricao_item`. Liga à internação migrada do mesmo cidadão cuja
// permanência cobre o instante da prescrição (admissão <= prescrição <= alta, ou ainda internado); sem internação correspondente, é ignorada.
// As doses administradas NÃO são migradas: `administracao_dose` exige quem aplicou e o sistema antigo não guardava isso (não inventamos autor).
// Suspensas entram como SUSPENSA (sem autor de suspensão). Idempotente por (internação, descrição, instante de criação do item).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-prescricoes-internacao.ts <prescricoes.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, internacao, prescricaoItem, usuario } from "../../sistema/src/db/schema";

type L = { cpf: string | null; cns: string | null; login: string | null; nome: string; conc: string | null; qtd: number | null; vezes: number | null; poso: string | null; forma: string | null; via: string | null; obs: string | null; quando: string; susp: boolean; doses: string[] | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`);

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  const ints = new Map<string, { id: string; de: number; ate: number }[]>();
  for (const i of await db.select({ id: internacao.id, c: internacao.cidadaoId, de: internacao.admitidoEm, ate: internacao.altaEm }).from(internacao)) {
    const l = ints.get(i.c) ?? []; l.push({ id: i.id, de: i.de.getTime(), ate: i.ate?.getTime() ?? Infinity }); ints.set(i.c, l);
  }
  const existentes = new Set((await db.select({ i: prescricaoItem.internacaoId, d: prescricaoItem.descricao, t: prescricaoItem.criadoEm }).from(prescricaoItem)).map((x) => `${x.i}|${x.d}|${x.t.getTime()}`));
  const r = { lidos: linhas.length, importados: 0, suspensas: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semInternacao: 0, dosesNaoMigradas: 0 };
  const lote: (typeof prescricaoItem.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    if (!pid) { r.semProfissional++; continue; }
    const quando = instante(l.quando), t = quando.getTime();
    const it = (ints.get(cid) ?? []).find((x) => x.de - 3600000 <= t && t <= x.ate + 3600000);
    if (!it) { r.semInternacao++; continue; }
    const descricao = [l.nome.trim(), l.conc?.trim()].filter(Boolean).join(" ").slice(0, 200);
    const chave = `${it.id}|${descricao}|${t}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    const frequencia = (l.forma?.trim() || l.poso?.trim() || (l.vezes ? `${l.vezes}x ao dia` : "") || "Conforme prescrição").slice(0, 200);
    const dose = (l.qtd ? `${l.qtd} ${l.conc?.trim() ?? "un"}` : l.conc?.trim() || "Conforme prescrição").slice(0, 100);
    lote.push({ internacaoId: it.id, prescritorId: pid, descricao, dose, via: l.via?.trim() || "Não informada", frequencia: l.obs?.trim() ? `${frequencia} — ${l.obs.trim()}`.slice(0, 300) : frequencia, status: l.susp ? "SUSPENSA" : "ATIVA", criadoEm: quando, atualizadoEm: quando });
    r.importados++; if (l.susp) r.suspensas++; r.dosesNaoMigradas += l.doses?.length ?? 0;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(prescricaoItem).values(lote.slice(i, i + 500));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
