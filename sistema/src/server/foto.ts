import { readFile } from "node:fs/promises";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao } from "@/db/schema";
import { caminhoAbsoluto, gravarArquivo, validarArquivo } from "./anexo";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const FOTO_MAX = 2 * 1024 * 1024;

/** Foto do cadastro (SIGSS entf_foto): JPG ou PNG de até 2 MB, na pasta de anexos; quem escreve no cadastro troca ou remove. A foto antiga não é lida de novo (o arquivo fica na pasta). */
export async function definirFoto(db: Db, ator: Ator, cidadaoId: string, p: { nome: string; bytes: Uint8Array }) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(cidadaoId);
  const ext = p.nome.includes(".") ? p.nome.split(".").pop()! : "";
  const { extensao } = validarArquivo(p.nome, ext, p.bytes);
  if (extensao !== "jpg" && extensao !== "png") throw new Error("A foto deve ser JPG ou PNG");
  if (p.bytes.byteLength > FOTO_MAX) throw new Error("Foto acima de 2 MB");
  const [c] = await db.select({ id: cidadao.id }).from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c) throw new Error("Paciente não encontrado");
  const { caminho, sha256 } = await gravarArquivo(p.bytes);
  await db.update(cidadao).set({ fotoCaminho: caminho, fotoSha256: sha256, fotoExt: extensao, fotoEm: new Date(), atualizadoEm: new Date() }).where(eq(cidadao.id, cidadaoId));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: cidadaoId, acao: "ALTERACAO", depois: { foto: sha256.slice(0, 12), tamanho: p.bytes.byteLength } });
}

export async function removerFoto(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(cidadaoId);
  const [c] = await db.select({ f: cidadao.fotoCaminho }).from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c) throw new Error("Paciente não encontrado");
  if (!c.f) throw new Error("O paciente não tem foto");
  await db.update(cidadao).set({ fotoCaminho: null, fotoSha256: null, fotoExt: null, fotoEm: null, atualizadoEm: new Date() }).where(eq(cidadao.id, cidadaoId));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: cidadaoId, acao: "ALTERACAO", depois: { foto: null } });
}

/** Lê a foto (registra a leitura na auditoria). */
export async function lerFoto(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "cidadao:ler");
  z.uuid().parse(cidadaoId);
  const [c] = await db.select({ f: cidadao.fotoCaminho, e: cidadao.fotoExt }).from(cidadao).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.f) throw new Error("Foto não encontrada");
  const bytes = await readFile(caminhoAbsoluto(c.f));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: cidadaoId, acao: "LEITURA", depois: { foto: true } });
  return { bytes, mime: c.e === "png" ? "image/png" : "image/jpeg" };
}
