// Importa as solicitações de regulação do último ano do sistema antigo (JSONL extraído fora do repositório: tb_regulacao)
// como encaminhamentos. Especialidade = destino desejado ou, na falta, o nome do procedimento na SIGTAP.
// Gravidade → risco (NORMAL=VERDE, URGENCIA=AMARELO, EMERGENCIA=VERMELHO). AUTORIZADO → AGENDADO; NEGADO/CANCELADO → CANCELADO.
// Solicitante: nome citado na justificativa ("Solicitante: …") quando existir como usuário; senão o login que registrou.
// Idempotente por (cidadão, origem, procedimento, data). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-regulacao.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, encaminhamento, estabelecimento, sigtapProcedimento, usuario } from "../../sistema/src/db/schema";

type R = { data: string; cpf: string | null; cns: string | null; cnes: string | null; login: string | null; proc: string | null; cid: string | null; grav: string | null; status: string | null; just: string | null; destino: string | null; dataPrev: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (s: string) => new Date(`${s.slice(0, 19)}-03:00`); // horário de Brasília
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const cid10 = (c: string | null) => (c && /^[A-Z]\d{2}\d?$/.test(c.toUpperCase()) ? (c.length === 4 ? `${c.slice(0, 3)}.${c[3]}` : c).toUpperCase() : null);
const RISCO: Record<string, string> = { NORMAL: "VERDE", URGENCIA: "AMARELO", EMERGENCIA: "VERMELHO" };
const STATUS: Record<string, string> = { PENDENTE: "PENDENTE", AUTORIZADO: "AGENDADO", NEGADO: "CANCELADO", CANCELADO: "CANCELADO", CANCELADA: "CANCELADO" };

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as R);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porNome = new Map<string, string>(), porCnes = new Map<string, string>(), nomeProc = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login, nome: usuario.nome }).from(usuario)) { porLogin.set(u.login, u.id); porNome.set(norm(u.nome), u.id); }
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  for (const p of await db.select({ c: sigtapProcedimento.codigo, n: sigtapProcedimento.nome }).from(sigtapProcedimento)) nomeProc.set(p.c, p.n);
  const existentes = new Set((await db.select({ c: encaminhamento.cidadaoId, o: encaminhamento.origemId, p: encaminhamento.procedimento, t: encaminhamento.criadoEm }).from(encaminhamento)).map((x) => `${x.c}|${x.o}|${x.p}|${x.t.getTime()}`));

  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semSolicitante: 0, semOrigem: 0, semCid: 0, semEspecialidade: 0 };
  const lote: (typeof encaminhamento.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const citado = /Solicitante:\s*(.+)/.exec(l.just ?? "")?.[1]?.trim();
    const sol = (citado && porNome.get(norm(citado))) || (l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined);
    if (!sol) { r.semSolicitante++; continue; }
    const origem = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!origem) { r.semOrigem++; continue; }
    const cidPrincipal = cid10(l.cid);
    if (!cidPrincipal) { r.semCid++; continue; }
    const especialidade = (l.destino?.trim() || (l.proc && nomeProc.get(l.proc)) || "").slice(0, 120);
    if (!especialidade) { r.semEspecialidade++; continue; }
    const quando = instante(l.data);
    const chave = `${cid}|${origem}|${l.proc ?? null}|${quando.getTime()}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    const status = STATUS[(l.status ?? "").toUpperCase()] ?? "PENDENTE";
    const justificativa = (/Justificativa:\s*([\s\S]*?)(?:\n\.{5,}|$)/.exec(l.just ?? "")?.[1] ?? l.just ?? "").trim() || "Sem justificativa informada";
    lote.push({
      cidadaoId: cid, origemId: origem, solicitanteId: sol, especialidade, procedimento: l.proc && /^\d{10}$/.test(l.proc) ? l.proc : null, cid10: cidPrincipal,
      risco: RISCO[(l.grav ?? "").toUpperCase()] ?? "VERDE", justificativa, status, destino: l.destino?.trim() || null,
      dataAgendada: status === "AGENDADO" ? l.dataPrev : null, motivoCancelamento: status === "CANCELADO" ? `Importado como ${l.status}` : null, criadoEm: quando,
    });
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(encaminhamento).values(lote.slice(i, i + 500));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
