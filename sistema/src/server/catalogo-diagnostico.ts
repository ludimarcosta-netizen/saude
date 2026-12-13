import { asc, ilike, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { ciap2, cid10 } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

/** "J189" → "J18.9" (subcategorias de 4 caracteres ganham o ponto, como o sistema digita e exibe). */
export const formatarCid = (codigo: string) => (codigo.length === 4 ? `${codigo.slice(0, 3)}.${codigo.slice(3)}` : codigo);
const semPonto = (s: string) => s.replace(/\./g, "").toUpperCase();
const termo = z.string().trim().max(60);

/**
 * Busca no CID-10 (SIGSS: busca com autocompletar): por código (prefixo, com ou sem ponto) ou por trecho da descrição. Até 20 resultados, categorias antes das subcategorias.
 * Qualquer perfil que lê prontuário ou escreve no cadastro pode consultar o catálogo (não traz dado pessoal).
 */
export async function buscarCid(db: Db, ator: Ator, q: string) {
  exigir(ator.perfil, "prontuario:ler");
  const t = termo.parse(q);
  if (t.length < 2) return [];
  const limpo = t.replace(/[%_\\]/g, "");
  const cod = semPonto(limpo);
  const porCodigo = /^[A-Z]\d{0,3}$/.test(cod);
  const r = await db.select().from(cid10).where(porCodigo ? ilike(cid10.codigo, `${cod}%`) : ilike(cid10.descricao, `%${limpo}%`)).orderBy(sql`length(${cid10.codigo})`, asc(cid10.codigo)).limit(20);
  return r.map((x) => ({ codigo: formatarCid(x.codigo), descricao: x.descricao }));
}

export async function buscarCiap(db: Db, ator: Ator, q: string) {
  exigir(ator.perfil, "prontuario:ler");
  const t = termo.parse(q);
  if (t.length < 2) return [];
  const limpo = t.replace(/[%_\\]/g, "");
  const r = await db.select().from(ciap2).where(or(ilike(ciap2.codigo, `${limpo}%`), ilike(ciap2.titulo, `%${limpo}%`))).orderBy(asc(ciap2.codigo)).limit(20);
  return r.map((x) => ({ codigo: x.codigo, descricao: x.titulo, cid: x.cid }));
}

/** Nome do diagnóstico de cada código informado (aceita "J18.9" ou "J189"); código fora do catálogo fica sem nome. Usado nas impressões. */
export async function descricoesCid(db: Db, codigos: (string | null | undefined)[]): Promise<Map<string, string>> {
  const cods = [...new Set(codigos.filter((c): c is string => !!c).map(semPonto))];
  if (!cods.length) return new Map();
  const r = await db.select().from(cid10).where(inArray(cid10.codigo, cods));
  return new Map(r.map((x) => [x.codigo, x.descricao]));
}
export const nomeCid = (m: Map<string, string>, codigo: string | null | undefined) => (codigo ? m.get(semPonto(codigo)) ?? "" : "");
