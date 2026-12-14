// Importa as internações do último ano do sistema antigo (JSONL extraído fora do repositório: tb_hosp_internacao + alta).
// Paciente por CPF/CNS, médico pelo login, leito pelo código gerado em migrar-leitos.ts. Caráter: URGENCIA (o antigo
// guarda em tabela própria ainda não mapeada). Sem alta = INTERNADO. Idempotente por (cidadão, leito, admissão).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-internacoes.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, internacao, leito, usuario } from "../../sistema/src/db/schema";

type I = { adm: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; setor: string; quarto: string; leito: string; cid: string | null; alta: string | null; saida: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`); // horário de Brasília
const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const sigla = (setor: string) => sem(setor).split(" ").map((p) => p[0]).join("").slice(0, 4);
const cid10 = (c: string | null) => (c && /^[A-Z]\d{2}\d?$/.test(c.toUpperCase()) ? (c.length === 4 ? `${c.slice(0, 3)}.${c[3]}` : c).toUpperCase() : null);
const motivo = (s: string | null) => {
  const t = sem(s ?? "");
  if (t.includes("OBITO")) return "OBITO";
  if (t.includes("EVASAO")) return "EVASAO";
  if (t.includes("TRANSFERENCIA")) return "TRANSFERENCIA";
  if (t.includes("MELHORADO") || t.includes("MAE")) return "MELHORADO";
  return "OUTROS";
};

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as I);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>(), porLeito = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  for (const l of await db.select({ id: leito.id, e: leito.estabelecimentoId, c: leito.codigo }).from(leito)) porLeito.set(`${l.e}|${l.c}`, l.id);
  const existentes = new Set((await db.select({ c: internacao.cidadaoId, l: internacao.leitoId, t: internacao.admitidoEm }).from(internacao)).map((x) => `${x.c}|${x.l}|${x.t.getTime()}`));

  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semMedico: 0, semLeito: 0, semCid: 0, conflitoAtiva: 0 };
  // as ativas por último: o banco só admite uma internação ativa por leito e por paciente
  const ordenadas = [...linhas].sort((a, b) => Number(!!b.alta) - Number(!!a.alta) || a.adm.localeCompare(b.adm));
  for (const l of ordenadas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const medico = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    if (!medico) { r.semMedico++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    const lid = eid ? porLeito.get(`${eid}|${`${sigla(l.setor)}-${l.quarto}-${l.leito}`.slice(0, 30)}`) : undefined;
    if (!eid || !lid) { r.semLeito++; continue; }
    const cidPrincipal = cid10(l.cid);
    if (!cidPrincipal) { r.semCid++; continue; }
    const adm = instante(l.adm);
    const chave = `${cid}|${lid}|${adm.getTime()}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    const ins = await db.insert(internacao).values({
      cidadaoId: cid, estabelecimentoId: eid, leitoId: lid, medicoId: medico, carater: "URGENCIA", cidPrincipal, admitidoEm: adm,
      altaEm: l.alta ? instante(l.alta) : null, motivoAlta: l.alta ? motivo(l.saida) : null, status: l.alta ? "ALTA" : "INTERNADO",
    }).onConflictDoNothing().returning({ id: internacao.id });
    if (ins.length) r.importados++; else r.conflitoAtiva++;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
