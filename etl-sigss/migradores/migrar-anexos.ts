// Importa os anexos de paciente do último ano (arquivos extraídos do sistema antigo fora do repositório: tb_isen_arquivo, até 10 MB).
// Entrada: uma pasta com meta.jsonl e um <id>.bin por arquivo. Valida tipo/assinatura como o upload (PDF, JPG, PNG); inválidos são contados e ignorados.
// Grava o conteúdo em ANEXOS_DIR (por hash) e os metadados em `anexo`. Idempotente por (cidadão, nome, data de criação, hash).
// Uso: DATABASE_URL=<banco> ANEXOS_DIR=<pasta> npx tsx scripts/migrar-anexos.ts <pasta-origem>
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { db, pool } from "../../sistema/src/db/client";
import { anexo, cidadao, usuario } from "../../sistema/src/db/schema";
import { gravarArquivo, validarArquivo } from "../../sistema/src/server/anexo";

type L = { id: string; cpf: string | null; cns: string | null; ext: string | null; nome: string | null; desc: string | null; restrito: boolean; quando: string; login: string | null };
const pasta = process.argv[2];
if (!pasta) throw new Error("Informe a pasta de origem");

async function main() {
  const linhas = readFileSync(join(pasta, "meta.jsonl"), "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as L);
  const porCpf = new Map<string, string>(), porCns = new Map<string, string>(), porLogin = new Map<string, string>();
  for (const c of await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao)) { if (c.cpf) porCpf.set(c.cpf, c.id); if (c.cns) porCns.set(c.cns, c.id); }
  for (const u of await db.select({ id: usuario.id, login: usuario.login }).from(usuario)) porLogin.set(u.login, u.id);
  const existentes = new Set((await db.select({ c: anexo.cidadaoId, n: anexo.nome, t: anexo.criadoEm, h: anexo.sha256 }).from(anexo)).map((x) => `${x.c}|${x.n}|${x.t.getTime()}|${x.h}`));
  const { createHash } = await import("node:crypto");
  const r = { lidos: linhas.length, importados: 0, jaExistiam: 0, semPaciente: 0, invalidos: 0 };
  for (const l of linhas) {
    const cid = (l.cpf && porCpf.get(l.cpf)) || (l.cns && porCns.get(l.cns));
    if (!cid) { r.semPaciente++; continue; }
    const bytes = new Uint8Array(readFileSync(join(pasta, `${l.id}.bin`)));
    const base = (l.nome ?? "documento").replace(/[\/\u0000-\u001f]/g, "_").trim() || "documento";
    let ext: string;
    try { ext = validarArquivo(base, l.ext ?? "", bytes).extensao; } catch { r.invalidos++; continue; }
    const nome = (base.toLowerCase().endsWith(`.${ext}`) ? base : `${base}.${ext}`).slice(0, 150);
    const quando = new Date(l.quando.replace(" ", "T") + (/[zZ]|[+-]\d\d(:?\d\d)?$/.test(l.quando) ? "" : "-03:00"));
    const sha = createHash("sha256").update(bytes).digest("hex");
    const chave = `${cid}|${nome}|${quando.getTime()}|${sha}`;
    if (existentes.has(chave)) { r.jaExistiam++; continue; }
    existentes.add(chave);
    const { caminho } = await gravarArquivo(bytes);
    await db.insert(anexo).values({ cidadaoId: cid, enviadoPorId: (l.login && porLogin.get(l.login.trim().toLowerCase())) || null, nome, descricao: l.desc?.trim().slice(0, 300) || null, extensao: ext, tamanho: bytes.byteLength, sha256: sha, caminho, restrito: l.restrito, criadoEm: quando, atualizadoEm: quando });
    r.importados++;
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
