import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, unificacaoCidadao, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const IDENT = /^[a-z][a-z0-9_]*$/;
const entradaSchema = z.object({ destinoId: z.uuid("Escolha o cadastro destino"), origemId: z.uuid("Escolha o cadastro duplicado"), motivo: z.string().trim().min(5, "Informe o motivo da unificação").max(300) });

/** Colunas de outras tabelas que apontam para cidadao.id, descobertas no catálogo: tabela nova com FK entra sozinha na unificação. */
async function referencias(tx: Db | Tx) {
  const r = await tx.execute<{ tabela: string; coluna: string }>(sql`
    select c.conrelid::regclass::text as tabela, a.attname as coluna
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'cidadao'::regclass and cardinality(c.conkey) = 1 and c.conrelid <> 'unificacao_cidadao'::regclass
    order by 1, 2`);
  const l = r.rows.map((x) => ({ tabela: String(x.tabela), coluna: String(x.coluna) }));
  for (const x of l) if (!IDENT.test(x.tabela) || !IDENT.test(x.coluna)) throw new Error("Tabela de referência inesperada");
  return l;
}
const codigo = (e: unknown) => (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;

async function par(tx: Db | Tx, destinoId: string, origemId: string) {
  if (destinoId === origemId) throw new Error("Escolha dois cadastros diferentes");
  const l = await tx.select().from(cidadao).where(and(inArray(cidadao.id, [destinoId, origemId]), isNull(cidadao.excluidoEm)));
  const destino = l.find((x) => x.id === destinoId), origem = l.find((x) => x.id === origemId);
  if (!destino || !origem) throw new Error("Cadastro não encontrado ou já unificado");
  return { destino, origem };
}

/** Prévia: quantos registros de cada tabela serão movidos do cadastro duplicado. */
export async function previaUnificacao(db: Db, ator: Ator, destinoId: string, origemId: string) {
  exigir(ator.perfil, "cidadao:excluir");
  const d = z.object({ a: z.uuid(), b: z.uuid() }).parse({ a: destinoId, b: origemId });
  const { destino, origem } = await par(db, d.a, d.b);
  const refs = await referencias(db);
  const contagens = await Promise.all(refs.map(async (r) => {
    const [x] = (await db.execute<{ n: string }>(sql`select count(*)::text as n from ${sql.identifier(r.tabela)} where ${sql.identifier(r.coluna)} = ${origem.id}`)).rows;
    return { ...r, n: Number(x.n) };
  }));
  return { destino, origem, tabelas: contagens.filter((x) => x.n > 0), total: contagens.reduce((a, x) => a + x.n, 0) };
}

export async function unificarCadastros(db: Db, ator: Ator, entrada: z.input<typeof entradaSchema>) {
  exigir(ator.perfil, "cidadao:excluir");
  const d = entradaSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const { destino, origem } = await par(tx, d.destinoId, d.origemId);
    await tx.execute(sql`select 1 from cidadao where id in (${d.destinoId}, ${d.origemId}) for update`);
    const movidos: { tabela: string; coluna: string; ids: string[] }[] = [];
    for (const r of await referencias(tx)) {
      try {
        const ids = (await tx.execute<{ id: string }>(sql`update ${sql.identifier(r.tabela)} set ${sql.identifier(r.coluna)} = ${d.destinoId} where ${sql.identifier(r.coluna)} = ${d.origemId} returning id`)).rows.map((x) => String(x.id));
        if (ids.length) movidos.push({ ...r, ids });
      } catch (e) {
        if (codigo(e) === "23505") throw new Error(`Os dois cadastros têm registros incompatíveis em "${r.tabela}" (ex.: gestação ativa ou internação em aberto nos dois). Resolva antes de unificar.`);
        throw e;
      }
    }
    const copiados: { cpf?: string; cns?: string } = {};
    if (!destino.cpf && origem.cpf) copiados.cpf = origem.cpf;
    if (!destino.cns && origem.cns) copiados.cns = origem.cns;
    await tx.update(cidadao).set({ excluidoEm: new Date(), ativo: false, atualizadoEm: new Date() }).where(eq(cidadao.id, origem.id));
    if (copiados.cpf || copiados.cns) await tx.update(cidadao).set({ ...copiados, atualizadoEm: new Date() }).where(eq(cidadao.id, destino.id));
    const total = movidos.reduce((a, x) => a + x.ids.length, 0);
    const [u] = await tx.insert(unificacaoCidadao).values({ destinoId: destino.id, origemId: origem.id, estabelecimentoId: ator.estabelecimentoId, feitoPorId: ator.usuarioId, motivo: d.motivo, documentosCopiados: copiados, movidos, totalMovidos: total }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: destino.id, acao: "ALTERACAO", depois: { unificacao: u.id, origem: origem.id, registrosMovidos: total } });
    return { id: u.id, totalMovidos: total };
  });
}

/** Desfaz a unificação: devolve ao cadastro reativado só os registros que foram movidos; o que o destino ganhou depois fica com ele. */
export async function desfazerUnificacao(db: Db, ator: Ator, unificacaoId: string) {
  exigir(ator.perfil, "cidadao:excluir");
  const id = z.uuid().parse(unificacaoId);
  return db.transaction(async (tx) => {
    const [u] = await tx.select().from(unificacaoCidadao).where(eq(unificacaoCidadao.id, id)).for("update");
    if (!u) throw new Error("Unificação não encontrada");
    if (u.desfeitoEm) throw new Error("Esta unificação já foi desfeita");
    const [destino] = await tx.select().from(cidadao).where(and(eq(cidadao.id, u.destinoId), isNull(cidadao.excluidoEm)));
    if (!destino) throw new Error("O cadastro destino não está mais ativo");
    let devolvidos = 0;
    for (const m of u.movidos) {
      if (!IDENT.test(m.tabela) || !IDENT.test(m.coluna) || !m.ids.every((x) => z.uuid().safeParse(x).success)) throw new Error("Histórico de unificação inválido");
      const r = (await tx.execute<{ id: string }>(sql`update ${sql.identifier(m.tabela)} set ${sql.identifier(m.coluna)} = ${u.origemId} where id in (${sql.join(m.ids.map((x) => sql`${x}`), sql`, `)}) and ${sql.identifier(m.coluna)} = ${u.destinoId} returning id`)).rows;
      devolvidos += r.length;
    }
    const retirar: { cpf?: null; cns?: null } = {};
    if (u.documentosCopiados.cpf && destino.cpf === u.documentosCopiados.cpf) retirar.cpf = null;
    if (u.documentosCopiados.cns && destino.cns === u.documentosCopiados.cns) retirar.cns = null;
    if (retirar.cpf === null || retirar.cns === null) await tx.update(cidadao).set({ ...retirar, atualizadoEm: new Date() }).where(eq(cidadao.id, destino.id));
    await tx.update(cidadao).set({ excluidoEm: null, ativo: true, atualizadoEm: new Date() }).where(eq(cidadao.id, u.origemId));
    await tx.update(unificacaoCidadao).set({ desfeitoEm: new Date(), desfeitoPorId: ator.usuarioId }).where(eq(unificacaoCidadao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: u.destinoId, acao: "ALTERACAO", depois: { desunificacao: id, origem: u.origemId, registrosDevolvidos: devolvidos } });
    return { devolvidos };
  });
}

export async function historicoUnificacoes(db: Db, ator: Ator, limite = 50) {
  exigir(ator.perfil, "cidadao:excluir");
  const dest = db.$with("dest").as(db.select({ id: cidadao.id, nome: cidadao.nome }).from(cidadao));
  const itens = await db.with(dest).select({ u: unificacaoCidadao, feitoPor: usuario.nome, destinoNome: dest.nome }).from(unificacaoCidadao)
    .innerJoin(usuario, eq(usuario.id, unificacaoCidadao.feitoPorId)).innerJoin(dest, eq(dest.id, unificacaoCidadao.destinoId)).orderBy(desc(unificacaoCidadao.criadoEm)).limit(Math.min(Math.max(limite, 1), 200));
  const origens = itens.length ? await db.select({ id: cidadao.id, nome: cidadao.nome }).from(cidadao).where(inArray(cidadao.id, itens.map((x) => x.u.origemId))) : [];
  const nomes = new Map(origens.map((x) => [x.id, x.nome]));
  return itens.map((x) => ({ ...x, origemNome: nomes.get(x.u.origemId) ?? "" }));
}
