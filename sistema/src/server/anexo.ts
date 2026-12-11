import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/db/client";
import { anexo, auditLog, cidadao } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir, pode } from "./rbac";

export const TAMANHO_MAX = 10 * 1024 * 1024;
const TIPOS: Record<string, { mime: string; assinatura: (b: Uint8Array) => boolean }> = {
  pdf: { mime: "application/pdf", assinatura: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 },
  jpg: { mime: "image/jpeg", assinatura: (b) => b[0] === 0xff && b[1] === 0xd8 },
  png: { mime: "image/png", assinatura: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
};
const normExt = (e: string) => { const x = e.toLowerCase().replace(/^\./, ""); return x === "jpeg" || x === "jfif" ? "jpg" : x; };

export const pastaAnexos = () => resolve(process.env.ANEXOS_DIR ?? join(process.cwd(), "data", "anexos"));
/** Caminho absoluto de um caminho relativo guardado; recusa qualquer coisa que escape da pasta de anexos. */
export function caminhoAbsoluto(rel: string): string {
  const base = pastaAnexos(), abs = resolve(base, rel);
  if (abs !== base && !abs.startsWith(base + sep)) throw new Error("Caminho de anexo inválido");
  return abs;
}
export async function gravarArquivo(bytes: Uint8Array): Promise<{ caminho: string; sha256: string }> {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const caminho = `${sha256.slice(0, 2)}/${sha256.slice(2, 4)}/${randomUUID()}`;
  const abs = caminhoAbsoluto(caminho);
  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, bytes);
  return { caminho, sha256 };
}

export function validarArquivo(nome: string, ext: string, bytes: Uint8Array): { extensao: string; mime: string } {
  const extensao = normExt(ext);
  const t = TIPOS[extensao];
  if (!t) throw new Error("Tipo não permitido (use PDF, JPG ou PNG)");
  if (bytes.byteLength === 0) throw new Error("Arquivo vazio");
  if (bytes.byteLength > TAMANHO_MAX) throw new Error("Arquivo acima de 10 MB");
  if (!t.assinatura(bytes)) throw new Error(`O conteúdo de "${nome}" não corresponde a um arquivo ${extensao.toUpperCase()}`);
  return { extensao, mime: t.mime };
}

export async function anexarArquivo(db: Db, ator: Ator, p: { cidadaoId: string; nome: string; descricao?: string; restrito?: boolean; bytes: Uint8Array }) {
  exigir(ator.perfil, "prontuario:escrever");
  const nome = p.nome.replace(/[\\/\u0000-\u001f]/g, "_").trim().slice(0, 150);
  const ext = nome.includes(".") ? nome.split(".").pop()! : "";
  const { extensao } = validarArquivo(nome, ext, p.bytes);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, p.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  const { caminho, sha256 } = await gravarArquivo(p.bytes);
  return db.transaction(async (tx) => {
    const [a] = await tx.insert(anexo).values({ cidadaoId: p.cidadaoId, estabelecimentoId: ator.estabelecimentoId, enviadoPorId: ator.usuarioId, nome, descricao: p.descricao?.trim().slice(0, 300) || null, extensao, tamanho: p.bytes.byteLength, sha256, caminho, restrito: !!p.restrito }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "anexo", entidadeId: a.id, acao: "INCLUSAO", depois: { cidadaoId: a.cidadaoId, nome: a.nome, tamanho: a.tamanho, restrito: a.restrito } });
    return a;
  });
}

export async function anexosDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const rows = await db.select().from(anexo).where(and(eq(anexo.cidadaoId, cidadaoId), isNull(anexo.excluidoEm))).orderBy(desc(anexo.criadoEm)).limit(100);
  return pode(ator.perfil, "prontuario:escrever") ? rows : rows.filter((a) => !a.restrito);
}

/** Lê o conteúdo de um anexo (registra a leitura na auditoria). Restrito só para quem escreve no prontuário. */
export async function lerAnexo(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:ler");
  const [a] = await db.select().from(anexo).where(and(eq(anexo.id, id), isNull(anexo.excluidoEm)));
  if (!a || (a.restrito && !pode(ator.perfil, "prontuario:escrever"))) throw new Error("Anexo não encontrado");
  const bytes = await readFile(caminhoAbsoluto(a.caminho));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "anexo", entidadeId: a.id, acao: "LEITURA", depois: { cidadaoId: a.cidadaoId } });
  return { a, bytes, mime: TIPOS[a.extensao]?.mime ?? "application/octet-stream" };
}
