// Importa os exames solicitados no último ano (JSONL extraído do sistema antigo fora do repositório:
// tb_itens_exames + tb_lab_exames_realizados[_linha]). Com laudo: status RESULTADO e o resultado é o texto "parâmetro: valor unidade"
// por linha do laudo. Sem laudo: SOLICITADO. Procedimento ausente na SIGTAP carregada ou sem solicitante identificável é ignorado.
// Idempotente por (cidadão, unidade, procedimento, data/hora do pedido). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-exames.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, exameLab, sigtapProcedimento, usuario } from "../../sistema/src/db/schema";

type L = { id: string; data: string; hora: string | null; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; proc: string; real: string | null; rhora: string | null; res: string | null; obs: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const instante = (d: string, h: string | null) => new Date(`${d}T${(h ?? "00:00:00").slice(0, 8)}-03:00`);

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>(), nomes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  for (const p of await db.select({ codigo: sigtapProcedimento.codigo, nome: sigtapProcedimento.nome }).from(sigtapProcedimento)) nomes.set(p.codigo, p.nome);
  const existentes = new Set((await db.select({ c: exameLab.cidadaoId, e: exameLab.estabelecimentoId, p: exameLab.procedimento, t: exameLab.criadoEm }).from(exameLab)).map((x) => `${x.c}|${x.e}|${x.p}|${x.t.getTime()}`));

  const r = { lidos: linhas.length, importados: 0, comResultado: 0, jaExistiam: 0, semPaciente: 0, semSolicitante: 0, semUnidade: 0, procedimentoForaDaSigtap: 0 };
  const lote: (typeof exameLab.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    if (!pid) { r.semSolicitante++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    const nome = nomes.get(l.proc);
    if (!nome) { r.procedimentoForaDaSigtap++; continue; }
    const criadoEm = instante(l.data, l.hora);
    const chave = `${cid}|${eid}|${l.proc}|${criadoEm.getTime()}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    const texto = [l.res, l.obs?.trim()].filter(Boolean).join("\n").trim();
    const comResultado = !!l.real && !!texto;
    const quando = l.real ? instante(l.real, l.rhora) : null;
    lote.push({ cidadaoId: cid, estabelecimentoId: eid, solicitanteId: pid, procedimento: l.proc, nomeExame: nome, criadoEm, atualizadoEm: criadoEm,
      ...(comResultado ? { status: "RESULTADO", coletadoEm: quando, resultado: texto.slice(0, 5000), resultadoEm: quando } : {}) });
    r.importados++; if (comResultado) r.comResultado++;
  }
  for (let i = 0; i < lote.length; i += 1000) await db.insert(exameLab).values(lote.slice(i, i + 1000));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
