// Importa os atestados e declarações do sistema antigo (JSONL de scripts/legado/extrair-atestados.py, fora do repositório).
// Paciente por CPF/CNS, profissional pelo login e unidade pelo CNES (já migrados). Idempotente: a chave do SIGSS fica na observação.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-atestados.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { atestado, cidadao, estabelecimento, usuario } from "../../sistema/src/db/schema";

type L = { chave: string; tipo: string; dias: number | null; ini: string | null; fim: string | null; hi: string | null; hf: string | null; apto: string | null; acomp: string | null; obs: string | null; mostrouCid: string | null; emitido: string; cnes: string | null; cpf: string | null; cns: string | null; login: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const TIPO: Record<string, string> = { AFASTAMENTO: "AFASTAMENTO", COMPARECIMENTO: "COMPARECIMENTO", SANIDADE: "SANIDADE", "LICENCA MATERNIDADE": "LICENCA_MATERNIDADE", ISOLAMENTO: "ISOLAMENTO" };
const hh = (h: string | null) => (h && /^\d{2}:\d{2}/.test(h) ? h.slice(0, 5) : null);

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const jaTem = new Set<string>();
  for (const a of await db.select({ o: atestado.observacao }).from(atestado)) { const m = a.o?.match(/\[SIGSS ([\d-]+)\]/); if (m) jaTem.add(m[1]); }
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, tipoDesconhecido: 0, semData: 0 };
  const lote: (typeof atestado.$inferInsert)[] = [];
  for (const l of linhas) {
    if (jaTem.has(l.chave)) { r.jaExistiam++; continue; }
    const tipo = TIPO[l.tipo]; if (!tipo) { r.tipoDesconhecido++; continue; }
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns)); if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined; if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined; if (!eid) { r.semUnidade++; continue; }
    const ini = (l.ini ?? l.emitido).slice(0, 10); if (!ini) { r.semData++; continue; }
    const emitido = new Date(`${l.emitido.slice(0, 19)}-03:00`);
    lote.push({
      cidadaoId: cid, profissionalId: pid, estabelecimentoId: eid, tipo, dias: l.dias || null, dataInicial: ini, dataFinal: l.fim ? l.fim.slice(0, 10) : null,
      horaInicial: hh(l.hi), horaFinal: hh(l.hf), mostrarCid: l.mostrouCid === "S", apto: tipo === "SANIDADE" ? l.apto === "t" : null, acompanhante: l.acomp,
      observacao: `${l.obs ? `${l.obs} ` : ""}[SIGSS ${l.chave}]`, criadoEm: emitido, atualizadoEm: emitido,
    } as typeof atestado.$inferInsert);
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 500) await db.insert(atestado).values(lote.slice(i, i + 500));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
