import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, senha } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const rotuloSenha = (s: { prioridade: boolean; numero: number }) => `${s.prioridade ? "P" : "N"}${String(s.numero).padStart(3, "0")}`;

/**
 * Emite a próxima senha do dia (N = normal, P = prioritária). Numeração sem lacuna nem repetição sob concorrência: a emissão é serializada por
 * unidade, dia e prioridade com um lock consultivo da transação (quem espera não perde rodada nem estoura tentativas). O índice único segue como garantia.
 */
export async function emitirSenha(db: Db, ator: Ator, prioridade: boolean) {
  exigir(ator.perfil, "fila:emitir");
  const dia = hojeBr();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`senha:${ator.estabelecimentoId}:${dia}:${prioridade}`}))`);
    const [s] = await tx.insert(senha).values({
      estabelecimentoId: ator.estabelecimentoId, dia, prioridade,
      numero: sql`(select coalesce(max(numero), 0) + 1 from senha where estabelecimento_id = ${ator.estabelecimentoId} and dia = ${dia} and prioridade = ${prioridade})`,
    }).returning();
    return s;
  });
}

/** Chama a próxima: prioritárias primeiro, depois ordem de emissão. Seguro contra dois guichês chamando ao mesmo tempo. */
export async function chamarProxima(db: Db, ator: Ator, guicheEntrada: string) {
  exigir(ator.perfil, "fila:chamar");
  const guiche = z.string().trim().min(1, "Informe o guichê").max(20).parse(guicheEntrada);
  return db.transaction(async (tx) => {
    const r = await tx.execute(sql`
      select id from senha where estabelecimento_id = ${ator.estabelecimentoId} and dia = ${hojeBr()} and status = 'AGUARDANDO'
      order by prioridade desc, emitida_em asc limit 1 for update skip locked`);
    const id = (r.rows[0] as { id: string } | undefined)?.id;
    if (!id) return null;
    const [s] = await tx.update(senha).set({ status: "CHAMADA", guiche, chamadaEm: new Date(), atualizadoEm: new Date() }).where(eq(senha.id, id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "senha", entidadeId: id, acao: "ALTERACAO", antes: { status: "AGUARDANDO" }, depois: { status: "CHAMADA", guiche } });
    return s;
  });
}

export async function encerrarSenha(db: Db, ator: Ator, id: string, desfecho: "ATENDIDA" | "AUSENTE") {
  exigir(ator.perfil, "fila:chamar");
  z.enum(["ATENDIDA", "AUSENTE"]).parse(desfecho);
  const [s] = await db.update(senha).set({ status: desfecho, atualizadoEm: new Date() })
    .where(and(eq(senha.id, id), eq(senha.estabelecimentoId, ator.estabelecimentoId), eq(senha.status, "CHAMADA"))).returning();
  if (!s) throw new Error("Senha não encontrada ou não está em chamada");
  return s;
}

/** Dados do painel: sem nome nem documento do paciente. */
export async function painel(db: Db, ator: Ator) {
  exigir(ator.perfil, "fila:ver");
  const dia = hojeBr();
  const base = and(eq(senha.estabelecimentoId, ator.estabelecimentoId), eq(senha.dia, dia));
  const chamadas = await db.select().from(senha).where(and(base, eq(senha.status, "CHAMADA"))).orderBy(desc(senha.chamadaEm)).limit(6);
  const [aguardando] = await db.select({ n: sql<number>`count(*)::int` }).from(senha).where(and(base, eq(senha.status, "AGUARDANDO")));
  const proximas = await db.select().from(senha).where(and(base, eq(senha.status, "AGUARDANDO"))).orderBy(desc(senha.prioridade), asc(senha.emitidaEm)).limit(5);
  return { chamadas: chamadas.map((s) => ({ id: s.id, senha: rotuloSenha(s), guiche: s.guiche })), aguardando: aguardando.n, proximas: proximas.map(rotuloSenha) };
}
