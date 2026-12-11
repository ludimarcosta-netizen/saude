// Completa CNS/CBO dos profissionais a partir do XML do CNES (XmlParaESUS31_<ibge>.zip, baixado no e-Gestor APS).
// Casa primeiro pelo CNS (quando o usuário já tem um), depois por nome normalizado, só quando exato e único. Não sobrescreve CNS/CBO já preenchidos.
// Uso: DATABASE_URL=<banco> npx tsx scripts/cnes-completar-profissionais.ts <arquivo.zip> [--aplicar]
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { count, desc, eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { atendimento, estabelecimento, usuario } from "../src/db/schema";
import { cnsValido } from "../src/lib/domain/cns";

const [arquivo, flag] = process.argv.slice(2);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const attr = (tag: string, n: string) => new RegExp(`${n}="([^"]*)"`).exec(tag)?.[1] ?? "";

async function main() {
  const xml = strFromU8(Object.values(unzipSync(readFileSync(arquivo)))[0]);
  const porNome = new Map<string, { cns: string; cbos: Set<string>; porUnidade: Map<string, Set<string>> }[]>();
  const porCns = new Map<string, { cns: string; cbos: Set<string>; porUnidade: Map<string, Set<string>> }>();
  for (const bloco of xml.split("<DADOS_PROFISSIONAIS").slice(1)) {
    const [cab, ...resto] = bloco.split("</DADOS_PROFISSIONAIS>")[0].split(">");
    const cns = attr(cab, "CO_CNS"), nome = norm(attr(cab, "NM_PROF"));
    if (!nome || !cnsValido(cns)) continue;
    const lotacoes = [...resto.join(">").matchAll(/CNES="(\d{7})"[^>]*?CO_CBO="(\d{6})"/g)];
    const cbos = new Set(lotacoes.map((m) => m[2]));
    const porUnidade = new Map<string, Set<string>>();
    for (const [, u, b] of lotacoes) porUnidade.set(u, (porUnidade.get(u) ?? new Set()).add(b));
    const reg = { cns, cbos, porUnidade };
    porNome.set(nome, [...(porNome.get(nome) ?? []), reg]);
    porCns.set(cns, reg);
  }
  const lista = await db.select().from(usuario);
  const r = { usuarios: lista.length, atualizados: 0, semCorrespondencia: 0, ambiguos: 0, cboAmbiguo: 0, cboPorUnidade: 0, jaCompletos: 0 };
  for (const u of lista) {
    if (u.cns && u.cbo) { r.jaCompletos++; continue; }
    const direto = u.cns ? porCns.get(u.cns) : undefined;
    const c = direto ? [direto] : porNome.get(norm(u.nome));
    if (!c) { r.semCorrespondencia++; continue; }
    if (c.length > 1) { r.ambiguos++; continue; }
    const cns = u.cns || c[0].cns;
    let cbo = u.cbo || (c[0].cbos.size === 1 ? [...c[0].cbos][0] : "");
    if (!cbo) {
      // vários CBOs: usa o da unidade onde o profissional mais atendeu, se ali for único
      const [top] = await db.select({ cnes: estabelecimento.cnes, n: count() }).from(atendimento).innerJoin(estabelecimento, eq(estabelecimento.id, atendimento.estabelecimentoId))
        .where(eq(atendimento.profissionalId, u.id)).groupBy(estabelecimento.cnes).orderBy(desc(count())).limit(1);
      const naUnidade = top ? c[0].porUnidade.get(top.cnes) : undefined;
      if (naUnidade?.size === 1) { cbo = [...naUnidade][0]; r.cboPorUnidade++; }
    }
    if (!u.cbo && !cbo) r.cboAmbiguo++;
    if (flag === "--aplicar") await db.update(usuario).set({ cns, cbo: cbo || null }).where(eq(usuario.id, u.id));
    r.atualizados++;
  }
  console.log(JSON.stringify({ ...r, modo: flag === "--aplicar" ? "aplicado" : "simulação" }));
}
main().finally(() => pool.end());
