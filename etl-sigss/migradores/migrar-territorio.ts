// Importa equipes (INE) e famílias/domicílios ativos do sistema antigo (JSONL extraídos fora do repositório:
// tb_equipe; tb_domicilios_enti_fisicas → tb_familia → tb_domicilio → tb_imoveis). O sistema antigo não liga o domicílio a uma unidade,
// então a unidade do domicílio é onde os membros mais foram atendidos (empate: a primeira); família sem nenhum atendimento migrado não entra.
// Cada cidadão fica só na primeira família em que aparece; responsável = o marcado, senão o primeiro membro.
// Idempotente: família com algum membro já em família ativa é pulada. Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-territorio.ts <equipes.jsonl> <familias.jsonl>
import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { cidadao, domicilio, equipe, estabelecimento, familia, familiaMembro } from "../../sistema/src/db/schema";

type Eq = { ine: string; nome: string; cnes: string | null };
type Fm = { fam: string; num: string | null; bolsa: boolean; dnum: string | null; dcep: string | null; dcomp: string | null; rua: string | null; bairro: string | null; resp: boolean; cpf: string | null; cns: string | null };
const [fEq, fFam] = process.argv.slice(2);
if (!fEq || !fFam) throw new Error("Uso: migrar-territorio.ts <equipes.jsonl> <familias.jsonl>");
const ler = <T>(f: string) => readFileSync(f, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as T);

async function main() {
  const porCnes = new Map<string, string>();
  for (const e of await db.select({ id: estabelecimento.id, cnes: estabelecimento.cnes }).from(estabelecimento)) porCnes.set(e.cnes, e.id);
  const r = { equipes: 0, familias: 0, membros: 0, famSemUnidade: 0, famJaExistiam: 0, membrosSemCadastro: 0, membrosEmOutraFamilia: 0 };

  for (const e of ler<Eq>(fEq)) {
    const eid = e.cnes ? porCnes.get(e.cnes) : undefined;
    if (!eid || !/^\d{10}$/.test(e.ine)) continue;
    const res = await db.insert(equipe).values({ estabelecimentoId: eid, ine: e.ine, nome: e.nome.trim().slice(0, 100) }).onConflictDoNothing().returning({ id: equipe.id });
    r.equipes += res.length;
  }

  const porCpf = new Map<string, string>(), porCns = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  const unidadePrincipal = new Map<string, string>();
  const top = await db.execute(sql`select distinct on (cidadao_id) cidadao_id, estabelecimento_id from (select cidadao_id, estabelecimento_id, count(*) n from atendimento group by 1, 2) t order by cidadao_id, n desc`);
  for (const t of top.rows as { cidadao_id: string; estabelecimento_id: string }[]) unidadePrincipal.set(t.cidadao_id, t.estabelecimento_id);
  const ocupados = new Set((await db.select({ c: familiaMembro.cidadaoId }).from(familiaMembro).innerJoin(familia, eq(familia.id, familiaMembro.familiaId)).where(eq(familia.ativa, true))).map((x) => x.c));

  const grupos = new Map<string, Fm[]>();
  for (const l of ler<Fm>(fFam)) { const g = grupos.get(l.fam) ?? []; g.push(l); grupos.set(l.fam, g); }
  for (const linhas of grupos.values()) {
    const membros: { id: string; resp: boolean }[] = [];
    for (const l of linhas) {
      const id = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
      if (!id) { r.membrosSemCadastro++; continue; }
      if (ocupados.has(id)) { r.membrosEmOutraFamilia++; continue; }
      if (!membros.some((m) => m.id === id)) membros.push({ id, resp: l.resp });
    }
    if (!membros.length) { r.famJaExistiam++; continue; }
    const cont = new Map<string, number>();
    for (const m of membros) { const u = unidadePrincipal.get(m.id); if (u) cont.set(u, (cont.get(u) ?? 0) + 1); }
    const estab = [...cont.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!estab) { r.famSemUnidade++; continue; }
    const resp = membros.find((m) => m.resp)?.id ?? membros[0].id;
    const base = linhas[0];
    const [dom] = await db.insert(domicilio).values({ estabelecimentoId: estab, cep: base.dcep && /^\d{8}$/.test(base.dcep) ? base.dcep : null, logradouro: base.rua?.slice(0, 200) ?? null, numero: base.dnum?.slice(0, 20) ?? null, complemento: base.dcomp?.slice(0, 100) ?? null, bairro: base.bairro?.slice(0, 100) ?? null }).returning({ id: domicilio.id });
    const [f] = await db.insert(familia).values({ domicilioId: dom.id, numero: base.num?.slice(0, 30) ?? null, bolsaFamilia: base.bolsa }).returning({ id: familia.id });
    await db.insert(familiaMembro).values(membros.map((m) => ({ familiaId: f.id, cidadaoId: m.id, responsavel: m.id === resp })));
    for (const m of membros) ocupados.add(m.id);
    r.familias++; r.membros += membros.length;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
