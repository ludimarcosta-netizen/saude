import { and, asc, eq, gte, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, chamadaAtendimento, cidadao, chegadaTriagem, triagem, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
export const chegadaSchema = z.object({ cidadaoId: z.uuid("Escolha o paciente"), acompanhante: z.preprocess(vazio, z.string().trim().max(120).optional()) });
const limites = (dia: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Data inválida"); const ini = new Date(`${dia}T00:00:00-03:00`); return [ini, new Date(ini.getTime() + 86400000)] as const; };

/** Registra a chegada do paciente para a triagem do dia. Um paciente não entra duas vezes na fila no mesmo dia enquanto estiver aguardando. */
export async function registrarChegada(db: Db, ator: Ator, entrada: z.input<typeof chegadaSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = chegadaSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  const [ini, fim] = limites(new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10));
  const [ja] = await db.select({ id: chegadaTriagem.id }).from(chegadaTriagem).where(and(eq(chegadaTriagem.cidadaoId, d.cidadaoId), eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), gte(chegadaTriagem.chegouEm, ini), lt(chegadaTriagem.chegouEm, fim), eq(chegadaTriagem.faltante, false), isNull(chegadaTriagem.saiuEm), isNull(chegadaTriagem.excluidoEm)));
  if (ja) throw new Error("Paciente já registrou chegada hoje");
  const [x] = await db.insert(chegadaTriagem).values({ cidadaoId: d.cidadaoId, acompanhante: d.acompanhante ?? null, estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: x.id, acao: "INCLUSAO", depois: { cidadaoId: d.cidadaoId } });
  return x;
}

async function marcar(db: Db, ator: Ator, id: string, set: Partial<typeof chegadaTriagem.$inferInsert>, acao: string) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  const [x] = await db.update(chegadaTriagem).set({ ...set, atualizadoEm: new Date() })
    .where(and(eq(chegadaTriagem.id, id), eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), eq(chegadaTriagem.faltante, false), isNull(chegadaTriagem.saiuEm), isNull(chegadaTriagem.excluidoEm))).returning();
  if (!x) throw new Error("Chegada não encontrada ou já encerrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: id, acao: "ALTERACAO", depois: { acao } });
  return x;
}
export const marcarFaltante = (db: Db, ator: Ator, id: string) => marcar(db, ator, id, { faltante: true }, "FALTANTE");
export const registrarSaida = (db: Db, ator: Ator, id: string) => marcar(db, ator, id, { saiuEm: new Date() }, "SAIDA");

/** Chegadas do dia com a situação da triagem: AGUARDANDO_TRIAGEM, TRIADO (há medida/risco após a chegada), FALTANTE ou SAIU. */
export async function chegadasDoDia(db: Db, ator: Ator, dia: string) {
  exigir(ator.perfil, "cidadao:ler");
  const [ini, fim] = limites(dia);
  const [ch, tri] = await Promise.all([
    db.select({ c: chegadaTriagem, nome: cidadao.nome }).from(chegadaTriagem).innerJoin(cidadao, eq(cidadao.id, chegadaTriagem.cidadaoId))
      .where(and(eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), gte(chegadaTriagem.chegouEm, ini), lt(chegadaTriagem.chegouEm, fim), isNull(chegadaTriagem.excluidoEm))).orderBy(asc(chegadaTriagem.chegouEm)),
    db.select({ c: triagem.cidadaoId, em: triagem.medidaEm, risco: triagem.risco, profissionalDestinoId: triagem.profissionalDestinoId, profissionalDestino: usuario.nome })
      .from(triagem)
      .leftJoin(usuario, eq(usuario.id, triagem.profissionalDestinoId))
      .where(and(eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, fim), isNull(triagem.excluidoEm))),
  ]);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return ch.map(({ c, nome }) => {
    const t = tri.filter((x) => x.c === c.cidadaoId && x.em >= c.chegouEm).sort((a, b) => b.em.getTime() - a.em.getTime())[0];
    const situacao = c.faltante ? "FALTANTE" : c.saiuEm ? "SAIU" : t ? "TRIADO" : "AGUARDANDO_TRIAGEM";
    return { ...c, nome, situacao, risco: t?.risco ?? null, profissionalDestinoId: t?.profissionalDestinoId ?? null, profissionalDestino: t?.profissionalDestino ?? null };
  });
}

const diaBr = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10);
/**
 * Relatório do Acolhimento/Triagem por período (máx. 92 dias): por dia, chegadas, triados, faltantes, saídas e aguardando;
 * espera até a primeira triagem depois da chegada (média e maior) e classificação de risco (a última do dia, como na fila).
 */
export async function relatorioTriagem(db: Db, ator: Ator, de: string, ate: string) {
  exigir(ator.perfil, "cidadao:ler");
  const [ini] = limites(de), [, fim] = limites(ate);
  if (fim <= ini) throw new Error("Período inválido");
  if (fim.getTime() - ini.getTime() > 92 * 86400000) throw new Error("Período máximo de 92 dias");
  const [ch, tri] = await Promise.all([
    db.select({ c: chegadaTriagem.cidadaoId, em: chegadaTriagem.chegouEm, faltante: chegadaTriagem.faltante, saiuEm: chegadaTriagem.saiuEm }).from(chegadaTriagem)
      .where(and(eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), gte(chegadaTriagem.chegouEm, ini), lt(chegadaTriagem.chegouEm, fim), isNull(chegadaTriagem.excluidoEm))).orderBy(asc(chegadaTriagem.chegouEm)),
    db.select({ c: triagem.cidadaoId, em: triagem.medidaEm, risco: triagem.risco }).from(triagem)
      .where(and(eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, ini), lt(triagem.medidaEm, new Date(fim.getTime() + 86400000)), isNull(triagem.excluidoEm))).orderBy(asc(triagem.medidaEm)),
  ]);
  const porC = new Map<string, { em: Date; risco: string | null }[]>();
  for (const t of tri) porC.set(t.c, [...(porC.get(t.c) ?? []), { em: t.em, risco: t.risco }]);
  type Dia = { dia: string; chegadas: number; triados: number; faltantes: number; saidas: number; aguardando: number; esperas: number[] };
  const dias = new Map<string, Dia>(), riscos: Record<string, number> = {};
  for (const x of ch) {
    const k = diaBr(x.em);
    const d = dias.get(k) ?? { dia: k, chegadas: 0, triados: 0, faltantes: 0, saidas: 0, aguardando: 0, esperas: [] };
    d.chegadas++;
    const primeira = (porC.get(x.c) ?? []).find((t) => t.em >= x.em && diaBr(t.em) === k);
    const ultimaRisco = (porC.get(x.c) ?? []).filter((t) => t.em >= x.em && diaBr(t.em) === k && t.risco).at(-1)?.risco;
    if (x.faltante) d.faltantes++;
    else if (x.saiuEm) d.saidas++;
    else if (primeira) { d.triados++; d.esperas.push(Math.round((primeira.em.getTime() - x.em.getTime()) / 60000)); if (ultimaRisco) riscos[ultimaRisco] = (riscos[ultimaRisco] ?? 0) + 1; }
    else d.aguardando++;
    dias.set(k, d);
  }
  const lista = [...dias.values()].map(({ esperas, ...d }) => ({ ...d, esperaMediaMin: esperas.length ? Math.round(esperas.reduce((a, b) => a + b, 0) / esperas.length) : null, esperaMaxMin: esperas.length ? Math.max(...esperas) : null }));
  const todas = [...dias.values()].flatMap((d) => d.esperas);
  const total = { chegadas: ch.length, triados: lista.reduce((a, d) => a + d.triados, 0), faltantes: lista.reduce((a, d) => a + d.faltantes, 0), saidas: lista.reduce((a, d) => a + d.saidas, 0), aguardando: lista.reduce((a, d) => a + d.aguardando, 0),
    esperaMediaMin: todas.length ? Math.round(todas.reduce((a, b) => a + b, 0) / todas.length) : null, esperaMaxMin: todas.length ? Math.max(...todas) : null };
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chegada_triagem", entidadeId: ator.estabelecimentoId, acao: "LEITURA", depois: { relatorio: [de, ate] } });
  return { dias: lista, total, riscos };
}

/** Chama para a triagem (SIGSS: Painel de Chamado Triagem): só quem registrou chegada hoje na unidade e ainda aguarda triagem. Aparece em /painel-triagem com nome público. */
export async function chamarParaTriagem(db: Db, ator: Ator, chegadaId: string, local: string) {
  exigir(ator.perfil, "fila:chamar");
  const d = z.object({ id: z.uuid(), local: z.string().trim().min(1, "Informe o local de triagem").max(60) }).parse({ id: chegadaId, local });
  const [c] = await db.select().from(chegadaTriagem).where(and(eq(chegadaTriagem.id, d.id), eq(chegadaTriagem.estabelecimentoId, ator.estabelecimentoId), isNull(chegadaTriagem.excluidoEm)));
  if (!c) throw new Error("Chegada não encontrada");
  const dia = diaBr(c.chegouEm);
  if (dia !== diaBr(new Date())) throw new Error("A chegada não é de hoje");
  if (c.faltante || c.saiuEm) throw new Error("Paciente já está encerrado na triagem");
  const jaTriado = await db.select({ id: triagem.id }).from(triagem).where(and(eq(triagem.cidadaoId, c.cidadaoId), eq(triagem.estabelecimentoId, ator.estabelecimentoId), gte(triagem.medidaEm, c.chegouEm), isNull(triagem.excluidoEm))).limit(1);
  if (jaTriado.length) throw new Error("Paciente já foi triado");
  const [x] = await db.insert(chamadaAtendimento).values({ cidadaoId: c.cidadaoId, estabelecimentoId: ator.estabelecimentoId, chamadoPorId: ator.usuarioId, local: d.local, etapa: "TRIAGEM" }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "chamada_atendimento", entidadeId: x.id, acao: "INCLUSAO", depois: { etapa: "TRIAGEM", local: d.local } });
  return x;
}
