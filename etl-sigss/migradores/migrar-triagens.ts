// Importa triagens/sinais vitais do último ano (JSONL extraído do sistema antigo fora do repositório: tb_triagem_enfermagem).
// Valores fora da faixa plausível (a mesma da tela) são descartados campo a campo; a triagem sem nenhuma medida válida é ignorada.
// Serve também para a antropometria avulsa (tb_antropometria: só peso e altura): medida com o mesmo peso, no mesmo dia e do mesmo cidadão de uma triagem já existente é tratada como duplicata.
// Altura < 3 é tratada como metros. Idempotente por (cidadão, unidade, instante da medida). Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-triagens.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, estabelecimento, triagem, usuario } from "../../sistema/src/db/schema";

type L = { data: string; hora: string | null; cnes: string | null; cpf: string | null; cns: string | null; login: string | null; peso: number | null; altura: number | null; temp: number | null; sis: number | null; dia: number | null; fc: number | null; fr: number | null; sat: number | null; glc: number | null; pc: number | null; obs: string | null };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const faixa = (v: number | null, min: number, max: number) => (v !== null && v !== undefined && v >= min && v <= max ? v : null);
const str = (v: number | null) => (v === null ? null : String(v));

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>(), porCnes = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const existentes = new Set((await db.select({ c: triagem.cidadaoId, e: triagem.estabelecimentoId, t: triagem.medidaEm }).from(triagem)).map((x) => `${x.c}|${x.e}|${x.t.getTime()}`));

  const diaPeso = new Set((await db.select({ c: triagem.cidadaoId, t: triagem.medidaEm, p: triagem.pesoKg }).from(triagem)).filter((x) => x.p).map((x) => `${x.c}|${new Date(x.t.getTime() - 3 * 3600000).toISOString().slice(0, 10)}|${Number(x.p).toFixed(1)}`));
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, semProfissional: 0, semUnidade: 0, semMedida: 0 };
  const lote: (typeof triagem.$inferInsert)[] = [];
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const pid = l.login ? porLogin.get(l.login.trim().toLowerCase()) : undefined;
    if (!pid) { r.semProfissional++; continue; }
    const eid = l.cnes ? porCnes.get(l.cnes) : undefined;
    if (!eid) { r.semUnidade++; continue; }
    const alt = l.altura !== null && l.altura > 0 && l.altura < 3 ? l.altura * 100 : l.altura;
    const sis = faixa(l.sis, 40, 300), dia = faixa(l.dia, 20, 200);
    const pa = sis !== null && dia !== null && sis > dia;
    const m = { pesoKg: str(faixa(l.peso, 0.3, 400)), alturaCm: str(faixa(alt, 20, 250)), temperaturaC: str(faixa(l.temp, 30, 45)), paSistolica: pa ? sis : null, paDiastolica: pa ? dia : null, frequenciaCardiaca: faixa(l.fc, 20, 300), frequenciaRespiratoria: faixa(l.fr, 4, 100), saturacaoO2: faixa(l.sat, 30, 100), glicemia: faixa(l.glc, 10, 1500), perimetroCefalicoCm: str(faixa(l.pc, 15, 70)) };
    if (Object.values(m).every((v) => v === null)) { r.semMedida++; continue; }
    const medidaEm = new Date(`${l.data}T${(l.hora ?? "00:00:00").slice(0, 8)}-03:00`);
    const chave = `${cid}|${eid}|${medidaEm.getTime()}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    if (m.pesoKg && diaPeso.has(`${cid}|${l.data}|${Number(m.pesoKg).toFixed(1)}`)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    if (m.pesoKg) diaPeso.add(`${cid}|${l.data}|${Number(m.pesoKg).toFixed(1)}`);
    lote.push({ cidadaoId: cid, profissionalId: pid, estabelecimentoId: eid, medidaEm, ...m, observacao: l.obs?.trim().slice(0, 1000) || null });
    r.importados++;
  }
  for (let i = 0; i < lote.length; i += 1000) await db.insert(triagem).values(lote.slice(i, i + 1000));
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
