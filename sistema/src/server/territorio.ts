import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { acesso, auditLog, cidadao, domicilio, equipe, equipeMembro, familia, familiaMembro, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { contatoSchema } from "./cidadao";
import { exigir } from "./rbac";

export const equipeSchema = z.object({ ine: z.string().regex(/^\d{10}$/, "INE com 10 dígitos"), nome: z.string().trim().min(2, "Informe o nome da equipe").max(100) });
export async function criarEquipe(db: Db, ator: Ator, entrada: z.input<typeof equipeSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = equipeSchema.parse(entrada);
  const [e] = await db.insert(equipe).values({ ...d, estabelecimentoId: ator.estabelecimentoId }).onConflictDoNothing().returning();
  if (!e) throw new Error("Já existe equipe com este INE");
  return e;
}

const caracteristicasShape = {
  microarea: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d{2}$/, "Microárea com 2 dígitos").optional()),
  tipoImovel: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).max(99).optional()),
  localizacao: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().refine((n) => [83, 84, 205].includes(n), "Localização inválida").optional()),
  situacaoMoradia: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().refine((n) => (n >= 75 && n <= 82) || n === 204, "Situação de moradia inválida").optional()),
};

export const caracteristicasSchema = z.object(caracteristicasShape);

const novaFamiliaSchema = z.object({
  responsavelId: z.uuid(),
  membrosIds: z.array(z.uuid()).max(30).default([]),
  numero: z.string().trim().max(30).optional(),
  bolsaFamilia: z.coerce.boolean().default(false),
  equipeId: z.uuid().optional(),
  endereco: contatoSchema.pick({ cep: true, logradouro: true, numero: true, complemento: true, bairro: true }),
  ...caracteristicasShape,
});

/** Cria domicílio + família com o responsável e os demais membros. Cidadão já em outra família ativa é recusado. */
export async function criarFamilia(db: Db, ator: Ator, entrada: z.input<typeof novaFamiliaSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = novaFamiliaSchema.parse(entrada);
  const ids = [...new Set([d.responsavelId, ...d.membrosIds])];
  return db.transaction(async (tx) => {
    const cs = await tx.select({ id: cidadao.id, ativo: cidadao.ativo }).from(cidadao).where(and(inArray(cidadao.id, ids), isNull(cidadao.excluidoEm)));
    if (cs.length !== ids.length || cs.some((c) => !c.ativo)) throw new Error("Cidadão inativo ou inexistente");
    const ja = await tx.select({ id: familiaMembro.cidadaoId }).from(familiaMembro).innerJoin(familia, eq(familia.id, familiaMembro.familiaId)).where(and(inArray(familiaMembro.cidadaoId, ids), eq(familia.ativa, true), isNull(familia.excluidoEm)));
    if (ja.length) throw new Error("Há cidadão que já pertence a uma família ativa");
    const [dom] = await tx.insert(domicilio).values({ estabelecimentoId: ator.estabelecimentoId, equipeId: d.equipeId, ...d.endereco, microarea: d.microarea, tipoImovel: d.tipoImovel, localizacao: d.localizacao, situacaoMoradia: d.situacaoMoradia }).returning();
    const [f] = await tx.insert(familia).values({ domicilioId: dom.id, numero: d.numero || null, bolsaFamilia: d.bolsaFamilia }).returning();
    await tx.insert(familiaMembro).values(ids.map((cidadaoId) => ({ familiaId: f.id, cidadaoId, responsavel: cidadaoId === d.responsavelId })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "familia", entidadeId: f.id, acao: "INCLUSAO", depois: { id: f.id, domicilioId: dom.id, membros: ids.length } });
    return f;
  });
}

/** Atualiza microárea, tipo de imóvel, localização e situação de moradia do domicílio (do estabelecimento do ator). */
export async function atualizarDomicilio(db: Db, ator: Ator, domicilioId: string, entrada: z.input<typeof caracteristicasSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = caracteristicasSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [antes] = await tx.select().from(domicilio).where(and(eq(domicilio.id, domicilioId), eq(domicilio.estabelecimentoId, ator.estabelecimentoId), isNull(domicilio.excluidoEm)));
    if (!antes) throw new Error("Domicílio não encontrado neste estabelecimento");
    const novo = { microarea: d.microarea ?? null, tipoImovel: d.tipoImovel ?? null, localizacao: d.localizacao ?? null, situacaoMoradia: d.situacaoMoradia ?? null };
    const [r] = await tx.update(domicilio).set({ ...novo, atualizadoEm: new Date() }).where(eq(domicilio.id, domicilioId)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "domicilio", entidadeId: domicilioId, acao: "ALTERACAO",
      antes: { microarea: antes.microarea, tipoImovel: antes.tipoImovel, localizacao: antes.localizacao, situacaoMoradia: antes.situacaoMoradia }, depois: novo });
    return r;
  });
}

export async function familiaDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "cidadao:ler");
  const [m] = await db.select({ familiaId: familiaMembro.familiaId }).from(familiaMembro).innerJoin(familia, eq(familia.id, familiaMembro.familiaId)).where(and(eq(familiaMembro.cidadaoId, cidadaoId), eq(familia.ativa, true), isNull(familia.excluidoEm))).limit(1);
  if (!m) return null;
  const [f] = await db.select().from(familia).where(eq(familia.id, m.familiaId));
  const [dom] = await db.select().from(domicilio).where(eq(domicilio.id, f.domicilioId));
  const membros = await db.select({ id: cidadao.id, nome: cidadao.nome, responsavel: familiaMembro.responsavel }).from(familiaMembro).innerJoin(cidadao, eq(cidadao.id, familiaMembro.cidadaoId)).where(eq(familiaMembro.familiaId, f.id)).orderBy(desc(familiaMembro.responsavel), cidadao.nome);
  return { f, dom, membros };
}

/** Famílias ativas do domicílio da unidade, com responsável e nº de membros (50 mais recentes). */
export async function familiasDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "cidadao:ler");
  return db.select({ id: familia.id, numero: familia.numero, logradouro: domicilio.logradouro, numeroEnd: domicilio.numero, bairro: domicilio.bairro, complemento: domicilio.complemento, bolsaFamilia: familia.bolsaFamilia,
      responsavel: sql<string | null>`(select c.nome from familia_membro m join cidadao c on c.id = m.cidadao_id where m.familia_id = ${familia.id} and m.responsavel limit 1)`,
      membros: sql<number>`(select count(*) from familia_membro m where m.familia_id = ${familia.id})::int`,
      risco: sql<string | null>`(select r.risco from risco_familiar r where r.familia_id = ${familia.id} order by r.criado_em desc limit 1)` })
    .from(familia).innerJoin(domicilio, eq(domicilio.id, familia.domicilioId))
    .where(and(eq(domicilio.estabelecimentoId, ator.estabelecimentoId), eq(familia.ativa, true), isNull(familia.excluidoEm))).orderBy(desc(familia.criadoEm)).limit(50);
}

export async function equipesDaUnidade(db: Db, ator: Ator) {
  exigir(ator.perfil, "cidadao:ler");
  return db.select().from(equipe).where(and(eq(equipe.estabelecimentoId, ator.estabelecimentoId), eq(equipe.ativa, true))).orderBy(equipe.nome);
}

const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const membroSchema = z.object({
  equipeId: z.uuid(), usuarioId: z.uuid("Escolha o profissional"),
  microarea: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d{2}$/, "Microárea com 2 dígitos").optional()),
  equipeMinima: z.coerce.boolean().default(false),
  entradaEm: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.iso.date("Data de entrada inválida").optional()),
});

/** Coloca o profissional na equipe (entrada hoje ou na data informada, nunca no futuro). O profissional precisa ter acesso a esta unidade e ainda não estar ativo na mesma equipe. */
export async function adicionarMembro(db: Db, ator: Ator, entrada: z.input<typeof membroSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = membroSchema.parse(entrada);
  const entradaEm = d.entradaEm ?? hojeBr();
  if (entradaEm > hojeBr()) throw new Error("A data de entrada não pode ser futura");
  return db.transaction(async (tx) => {
    const [e] = await tx.select({ id: equipe.id }).from(equipe).where(and(eq(equipe.id, d.equipeId), eq(equipe.estabelecimentoId, ator.estabelecimentoId), eq(equipe.ativa, true), isNull(equipe.excluidoEm)));
    if (!e) throw new Error("Equipe não encontrada nesta unidade");
    const [u] = await tx.select({ id: usuario.id }).from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id))
      .where(and(eq(usuario.id, d.usuarioId), eq(usuario.ativo, true), isNull(usuario.excluidoEm), eq(acesso.estabelecimentoId, ator.estabelecimentoId))).limit(1);
    if (!u) throw new Error("Profissional inexistente, inativo ou sem acesso a esta unidade");
    try {
      const [m] = await tx.insert(equipeMembro).values({ equipeId: d.equipeId, usuarioId: d.usuarioId, microarea: d.microarea ?? null, equipeMinima: d.equipeMinima, entradaEm }).returning();
      await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "equipe_membro", entidadeId: m.id, acao: "INCLUSAO", depois: { equipeId: d.equipeId, usuarioId: d.usuarioId } });
      return m;
    } catch (err) {
      if ((err as { code?: string; cause?: { code?: string } }).code === "23505" || (err as { cause?: { code?: string } }).cause?.code === "23505") throw new Error("Profissional já é membro ativo desta equipe");
      throw err;
    }
  });
}

/** Encerra a participação (data de saída hoje ou informada, entre a entrada e hoje). */
export async function encerrarMembro(db: Db, ator: Ator, id: string, saidaEm?: string) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  const saida = z.iso.date("Data de saída inválida").default(hojeBr()).parse(saidaEm || undefined);
  if (saida > hojeBr()) throw new Error("A data de saída não pode ser futura");
  const [x] = await db.select({ m: equipeMembro }).from(equipeMembro).innerJoin(equipe, eq(equipe.id, equipeMembro.equipeId))
    .where(and(eq(equipeMembro.id, id), eq(equipe.estabelecimentoId, ator.estabelecimentoId), isNull(equipeMembro.saidaEm), isNull(equipeMembro.excluidoEm)));
  if (!x) throw new Error("Vínculo não encontrado ou já encerrado");
  if (saida < x.m.entradaEm) throw new Error("A saída não pode ser anterior à entrada");
  await db.update(equipeMembro).set({ saidaEm: saida, atualizadoEm: new Date() }).where(eq(equipeMembro.id, id));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "equipe_membro", entidadeId: id, acao: "ALTERACAO", antes: { saidaEm: null }, depois: { saidaEm: saida } });
}

/** Equipes da unidade com os membros ativos (nome, microárea, entrada). */
export async function equipesComMembros(db: Db, ator: Ator) {
  const equipes = await equipesDaUnidade(db, ator);
  if (!equipes.length) return [];
  const ms = await db.select({ m: equipeMembro, nome: usuario.nome, cbo: usuario.cbo }).from(equipeMembro).innerJoin(usuario, eq(usuario.id, equipeMembro.usuarioId))
    .where(and(inArray(equipeMembro.equipeId, equipes.map((e) => e.id)), isNull(equipeMembro.saidaEm), isNull(equipeMembro.excluidoEm))).orderBy(usuario.nome);
  return equipes.map((e) => ({ ...e, membros: ms.filter((x) => x.m.equipeId === e.id) }));
}

/** INE da equipe ativa de cada profissional da unidade (a de entrada mais antiga quando há mais de uma). Usado no cabeçalho das fichas do e-SUS. */
export async function inePorProfissional(db: Db, estabelecimentoId: string): Promise<Map<string, string>> {
  const r = await db.select({ usuarioId: equipeMembro.usuarioId, ine: equipe.ine }).from(equipeMembro).innerJoin(equipe, eq(equipe.id, equipeMembro.equipeId))
    .where(and(eq(equipe.estabelecimentoId, estabelecimentoId), eq(equipe.ativa, true), isNull(equipe.excluidoEm), isNull(equipeMembro.saidaEm), isNull(equipeMembro.excluidoEm))).orderBy(equipeMembro.entradaEm, equipe.ine);
  const out = new Map<string, string>();
  for (const x of r) if (!out.has(x.usuarioId)) out.set(x.usuarioId, x.ine);
  return out;
}
