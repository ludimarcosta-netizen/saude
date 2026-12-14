// Importa, do último ano, as prescrições de medicação (com as doses administradas) e as evoluções de enfermagem do pronto-atendimento
// (JSONL extraídos do sistema antigo fora do repositório: tb_hosp_prescricao_medica/_realizada e tb_evolucao_enfermagem, ligados ao agendamento).
// Prescrição de internação (777) NÃO entra aqui: pertence ao fluxo de internação. O sistema antigo não guardava quem aplicou cada dose.
// Idempotente: prescrição por (cidadão, unidade, medicamento, data/hora); evolução por (cidadão, unidade, data/hora, autor).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-pronto-atendimento.ts <medicacoes.jsonl> <evolucoes.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, medicacaoAtendimento, medicacaoDose, registroEnfermagem, usuario } from "../../sistema/src/db/schema";

type Base = { cnes: string | null; cpf: string | null; cns: string | null; login: string | null; quando: string };
type Med = Base & { nome: string; conc: string | null; qtd: number | null; vezes: number | null; poso: string | null; forma: string | null; via: string | null; obs: string | null; susp: boolean; doses: string[] | null };
type Evo = Base & { rotina: string | null; obs: string | null; tipoobs: string | null; pa: string | null; temp: number | null; diurese: string | null; evac: string | null; vomito: string | null; hgt: string | null; fr: number | null; pulso: number | null; sat: number | null };
const [fMed, fEvo] = process.argv.slice(2);
if (!fMed || !fEvo) throw new Error("Uso: migrar-pronto-atendimento.ts <medicacoes.jsonl> <evolucoes.jsonl>");
const ler = <T>(f: string) => readFileSync(f, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as T);
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`);

async function main() {
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const resolver = (l: Base) => {
    const c = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    const p = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    const e = l.cnes ? porCnes.get(l.cnes) : undefined;
    return c && p && e ? { c, p, e } : null;
  };
  const r = { medicacoes: 0, doses: 0, medJaExistiam: 0, medSemVinculo: 0, evolucoes: 0, evoJaExistiam: 0, evoSemVinculo: 0, evoSemTexto: 0 };

  const meds = await db.select({ c: medicacaoAtendimento.cidadaoId, e: medicacaoAtendimento.estabelecimentoId, m: medicacaoAtendimento.medicamento, t: medicacaoAtendimento.prescritaEm }).from(medicacaoAtendimento);
  const medExist = new Set(meds.map((x) => `${x.c}|${x.e}|${x.m}|${x.t.getTime()}`));
  const loteMed: { v: typeof medicacaoAtendimento.$inferInsert; doses: Date[] }[] = [];
  for (const l of ler<Med>(fMed)) {
    const k = resolver(l);
    if (!k) { r.medSemVinculo++; continue; }
    const medicamento = [l.nome.trim(), l.conc?.trim()].filter(Boolean).join(" ").slice(0, 200);
    const quando = instante(l.quando);
    const chave = `${k.c}|${k.e}|${medicamento}|${quando.getTime()}`;
    if (medExist.has(chave)) { r.medJaExistiam++; continue; }
    medExist.add(chave);
    const posologia = (l.forma?.trim() || l.poso?.trim() || (l.vezes ? `${l.vezes}x ao dia` : "") || "Conforme prescrição").slice(0, 500);
    loteMed.push({ v: { cidadaoId: k.c, prescritorId: k.p, estabelecimentoId: k.e, prescritaEm: quando, medicamento, posologia: l.obs?.trim() ? `${posologia} — ${l.obs.trim()}`.slice(0, 500) : posologia, via: l.via?.trim() || null, status: l.susp ? "SUSPENSA" : "ATIVA" }, doses: (l.doses ?? []).map(instante) });
  }
  for (let i = 0; i < loteMed.length; i += 1000) {
    const parte = loteMed.slice(i, i + 1000);
    const ins = await db.insert(medicacaoAtendimento).values(parte.map((x) => x.v)).returning({ id: medicacaoAtendimento.id });
    const doses = parte.flatMap((x, j) => x.doses.map((d) => ({ medicacaoId: ins[j].id, administradaEm: d })));
    for (let q = 0; q < doses.length; q += 2000) await db.insert(medicacaoDose).values(doses.slice(q, q + 2000));
    r.medicacoes += parte.length; r.doses += doses.length;
  }

  const evs = await db.select({ c: registroEnfermagem.cidadaoId, e: registroEnfermagem.estabelecimentoId, a: registroEnfermagem.autorId, t: registroEnfermagem.registradoEm }).from(registroEnfermagem);
  const evExist = new Set(evs.map((x) => `${x.c}|${x.e}|${x.a}|${x.t.getTime()}`));
  const loteEv: (typeof registroEnfermagem.$inferInsert)[] = [];
  for (const l of ler<Evo>(fEvo)) {
    const k = resolver(l);
    if (!k) { r.evoSemVinculo++; continue; }
    const sinais = [l.pa && `PA ${l.pa}`, l.temp && `T ${l.temp} °C`, l.pulso && `FC ${l.pulso}`, l.fr && `FR ${l.fr}`, l.sat && `SpO₂ ${l.sat}%`, l.hgt?.trim() && `HGT ${l.hgt.trim()}`].filter(Boolean).join(" · ");
    const extras = [l.diurese?.trim() && `Diurese: ${l.diurese.trim()}`, l.evac?.trim() && `Evacuação: ${l.evac.trim()}`, l.vomito?.trim() && `Vômito: ${l.vomito.trim()}`].filter(Boolean).join(" | ");
    const texto = [l.rotina && `[${l.rotina.trim()}]`, l.obs?.trim(), sinais, extras].filter(Boolean).join("\n").trim();
    if (texto.length < 3) { r.evoSemTexto++; continue; }
    const quando = instante(l.quando);
    const chave = `${k.c}|${k.e}|${k.p}|${quando.getTime()}`;
    if (evExist.has(chave)) { r.evoJaExistiam++; continue; }
    evExist.add(chave);
    loteEv.push({ cidadaoId: k.c, autorId: k.p, estabelecimentoId: k.e, registradoEm: quando, texto: texto.slice(0, 5000) });
    r.evolucoes++;
  }
  for (let i = 0; i < loteEv.length; i += 1000) await db.insert(registroEnfermagem).values(loteEv.slice(i, i + 1000));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
