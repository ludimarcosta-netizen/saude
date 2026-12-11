// Completa CNS/CBO dos profissionais a partir do XML do CNES (XmlParaESUS31_<ibge>.zip, baixado no e-Gestor APS).
// Casa por nome normalizado, só quando exato e único. Não sobrescreve CNS/CBO já preenchidos.
// Uso: DATABASE_URL=<banco> npx tsx scripts/cnes-completar-profissionais.ts <arquivo.zip> [--aplicar]
import { readFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { usuario } from "../src/db/schema";
import { cnsValido } from "../src/lib/domain/cns";

const [arquivo, flag] = process.argv.slice(2);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const attr = (tag: string, n: string) => new RegExp(`${n}="([^"]*)"`).exec(tag)?.[1] ?? "";

async function main() {
  const xml = strFromU8(Object.values(unzipSync(readFileSync(arquivo)))[0]);
  const porNome = new Map<string, { cns: string; cbos: Set<string> }[]>();
  for (const bloco of xml.split("<DADOS_PROFISSIONAIS").slice(1)) {
    const [cab, ...resto] = bloco.split("</DADOS_PROFISSIONAIS>")[0].split(">");
    const cns = attr(cab, "CO_CNS"), nome = norm(attr(cab, "NM_PROF"));
    if (!nome || !cnsValido(cns)) continue;
    const cbos = new Set([...resto.join(">").matchAll(/CO_CBO="(\d{6})"/g)].map((m) => m[1]));
    porNome.set(nome, [...(porNome.get(nome) ?? []), { cns, cbos }]);
  }
  const lista = await db.select().from(usuario);
  const r = { usuarios: lista.length, atualizados: 0, semCorrespondencia: 0, ambiguos: 0, cboAmbiguo: 0, jaCompletos: 0 };
  for (const u of lista) {
    if (u.cns && u.cbo) { r.jaCompletos++; continue; }
    const c = porNome.get(norm(u.nome));
    if (!c) { r.semCorrespondencia++; continue; }
    if (c.length > 1) { r.ambiguos++; continue; }
    const cns = u.cns || c[0].cns;
    const cbo = u.cbo || (c[0].cbos.size === 1 ? [...c[0].cbos][0] : "");
    if (!u.cbo && !cbo) r.cboAmbiguo++;
    if (flag === "--aplicar") await db.update(usuario).set({ cns, cbo: cbo || null }).where(eq(usuario.id, u.id));
    r.atualizados++;
  }
  console.log(JSON.stringify({ ...r, modo: flag === "--aplicar" ? "aplicado" : "simulação" }));
}
main().finally(() => pool.end());
