import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { presencaProfissional } from "@/db/schema";
import type { Ator } from "./cidadao";

/** Duração da janela de presença ativa por CNES (alinhada à sessão JWT de 8h). */
export const JANELA_PRESENCA_MS = 8 * 3600 * 1000;

const MINIMO_ATUALIZACAO_MS = 2 * 60 * 1000;

/** Inicia sessão de atendimento do profissional no CNES (encerra presenças anteriores em aberto e abre uma nova). */
export async function iniciarPresenca(
  db: Db,
  entrada: { usuarioId: string; estabelecimentoId: string; local?: string | null },
) {
  const agora = new Date();
  const local = entrada.local?.trim().slice(0, 60) || null;
  await db
    .update(presencaProfissional)
    .set({ saiuEm: agora })
    .where(and(eq(presencaProfissional.usuarioId, entrada.usuarioId), isNull(presencaProfissional.saiuEm)));

  const [nova] = await db
    .insert(presencaProfissional)
    .values({
      usuarioId: entrada.usuarioId,
      estabelecimentoId: entrada.estabelecimentoId,
      local,
      entrouEm: agora,
      ultimoAcessoEm: agora,
    })
    .returning();
  return nova;
}

/** Encerra todas as presenças abertas do usuário (logout ou troca de unidade). */
export async function encerrarPresenca(db: Db, usuarioId: string) {
  await db
    .update(presencaProfissional)
    .set({ saiuEm: new Date() })
    .where(and(eq(presencaProfissional.usuarioId, usuarioId), isNull(presencaProfissional.saiuEm)));
}

/** Define ou altera o consultório/sala atual da presença aberta do profissional na unidade (espelho de tb_atco_local_chamar). */
export async function definirLocalPresenca(db: Db, ator: Ator, local: string) {
  const sala = z.string().trim().min(1, "Informe o consultório ou sala").max(60).parse(local);
  const agora = new Date();
  const [aberta] = await db
    .select({ id: presencaProfissional.id })
    .from(presencaProfissional)
    .where(
      and(
        eq(presencaProfissional.usuarioId, ator.usuarioId),
        eq(presencaProfissional.estabelecimentoId, ator.estabelecimentoId),
        isNull(presencaProfissional.saiuEm),
      ),
    )
    .orderBy(desc(presencaProfissional.entrouEm))
    .limit(1);

  if (aberta) {
    const [atualizada] = await db
      .update(presencaProfissional)
      .set({ local: sala, ultimoAcessoEm: agora })
      .where(eq(presencaProfissional.id, aberta.id))
      .returning();
    return atualizada;
  }

  return iniciarPresenca(db, { usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, local: sala });
}

/** Atualiza ultimoAcessoEm da presença aberta (throttled a cada 2 min; cria registro caso o usuário já estivesse logado por JWT). */
export async function tocarPresenca(db: Db, usuarioId: string, estabelecimentoId: string) {
  const agora = new Date();
  const [aberta] = await db
    .select({ id: presencaProfissional.id, ultimoAcessoEm: presencaProfissional.ultimoAcessoEm })
    .from(presencaProfissional)
    .where(
      and(
        eq(presencaProfissional.usuarioId, usuarioId),
        eq(presencaProfissional.estabelecimentoId, estabelecimentoId),
        isNull(presencaProfissional.saiuEm),
      ),
    )
    .orderBy(desc(presencaProfissional.entrouEm))
    .limit(1);

  if (!aberta) {
    await iniciarPresenca(db, { usuarioId, estabelecimentoId });
    return;
  }

  if (agora.getTime() - aberta.ultimoAcessoEm.getTime() >= MINIMO_ATUALIZACAO_MS) {
    await db.update(presencaProfissional).set({ ultimoAcessoEm: agora }).where(eq(presencaProfissional.id, aberta.id));
  }
}

/** Mapa de usuários com presença ativa neste CNES (`saiuEm IS NULL` e atividade dentro da janela de 8h): usuarioId -> local. */
export async function presencasAtivasNaUnidade(db: Db, estabelecimentoId: string): Promise<Map<string, string | null>> {
  const limite = new Date(Date.now() - JANELA_PRESENCA_MS);
  const rows = await db
    .select({
      usuarioId: presencaProfissional.usuarioId,
      local: presencaProfissional.local,
      entrouEm: presencaProfissional.entrouEm,
    })
    .from(presencaProfissional)
    .where(
      and(
        eq(presencaProfissional.estabelecimentoId, estabelecimentoId),
        isNull(presencaProfissional.saiuEm),
        gte(presencaProfissional.ultimoAcessoEm, limite),
      ),
    )
    .orderBy(desc(presencaProfissional.entrouEm));

  const out = new Map<string, string | null>();
  for (const r of rows) {
    if (!out.has(r.usuarioId)) out.set(r.usuarioId, r.local ?? null);
  }
  return out;
}

/** Consultório/sala da presença ativa atual do profissional nesta unidade, ou string vazia. */
export async function localAtivoDoUsuario(db: Db, usuarioId: string, estabelecimentoId: string): Promise<string> {
  const limite = new Date(Date.now() - JANELA_PRESENCA_MS);
  const [r] = await db
    .select({ local: presencaProfissional.local })
    .from(presencaProfissional)
    .where(
      and(
        eq(presencaProfissional.usuarioId, usuarioId),
        eq(presencaProfissional.estabelecimentoId, estabelecimentoId),
        isNull(presencaProfissional.saiuEm),
        gte(presencaProfissional.ultimoAcessoEm, limite),
      ),
    )
    .orderBy(desc(presencaProfissional.entrouEm))
    .limit(1);
  return r?.local ?? "";
}
