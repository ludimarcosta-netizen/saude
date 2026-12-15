import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, odontoAnamnese, planoOdonto, planoOdontoDente, planoOdontoProcedimento, usuario } from "@/db/schema";
import { hojeNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

/** Dentes na numeração FDI: permanentes 11–48 (quadrantes 1–4, dentes 1–8) e decíduos 51–85 (quadrantes 5–8, dentes 1–5). */
export function denteValido(n: number): boolean {
  const q = Math.floor(n / 10), d = n % 10;
  return (q >= 1 && q <= 4 && d >= 1 && d <= 8) || (q >= 5 && q <= 8 && d >= 1 && d <= 5);
}
const vazio = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : v);
const itemSchema = z.object({
  procedimento: z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos"),
  dente: z.preprocess(vazio, z.coerce.number().int().refine(denteValido, "Dente inválido (numeração FDI, ex.: 16, 46, 55)").optional()),
  face: z.preprocess(vazio, z.string().trim().toUpperCase().regex(/^[MDVLPOI]$/, "Face deve ser M, D, V, L, P, O ou I").optional()),
  sextante: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().toUpperCase().regex(/^S[1-6]$/, "Sextante deve ser S1 a S6").optional()),
  dataPrevista: z.preprocess(vazio, z.iso.date().optional()),
  observacao: z.string().trim().max(500).optional(),
}).refine((i) => !i.face || i.dente !== undefined, { message: "Informe o dente quando houver face" })
  .refine((i) => !i.sextante || i.dente === undefined, { message: "Informe o dente ou o sextante, não os dois" });
export const planoSchema = z.object({ cidadaoId: z.uuid(), itens: z.array(itemSchema).min(1, "Inclua ao menos um procedimento").max(40) });

export async function criarPlanoOdonto(db: Db, ator: Ator, entrada: z.input<typeof planoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = planoSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  for (const i of d.itens) if (!(await buscarProcedimento(db, i.procedimento))) throw new Error(`Procedimento ${i.procedimento} não existe na tabela SIGTAP carregada`);
  return db.transaction(async (tx) => {
    const [p] = await tx.insert(planoOdonto).values({ cidadaoId: d.cidadaoId, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, inicio: hojeNoFuso() }).returning();
    await tx.insert(planoOdontoProcedimento).values(d.itens.map((i) => ({ ...i, planoId: p.id })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "plano_odonto", entidadeId: p.id, acao: "INCLUSAO", depois: { id: p.id, cidadaoId: d.cidadaoId, itens: d.itens.length } });
    return p;
  });
}

export async function planosOdontoDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  const ps = await db.select().from(planoOdonto).where(and(eq(planoOdonto.cidadaoId, cidadaoId), isNull(planoOdonto.excluidoEm))).orderBy(desc(planoOdonto.inicio), desc(planoOdonto.criadoEm)).limit(10);
  const itens = ps.length ? await db.select().from(planoOdontoProcedimento).where(inArray(planoOdontoProcedimento.planoId, ps.map((p) => p.id))) : [];
  const dentes = ps.length ? await db.select().from(planoOdontoDente).where(inArray(planoOdontoDente.planoId, ps.map((p) => p.id))).orderBy(planoOdontoDente.dente) : [];
  return ps.map((p) => ({ p, itens: itens.filter((i) => i.planoId === p.id), dentes: dentes.filter((d) => d.planoId === p.id) }));
}

/** Marca o procedimento como realizado; quando todos terminam (ou são cancelados) o plano é finalizado. */
export async function finalizarProcedimentoOdonto(db: Db, ator: Ator, procedimentoId: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(procedimentoId);
  return db.transaction(async (tx) => {
    const [alvo] = await tx
      .select({ id: planoOdontoProcedimento.id, planoId: planoOdontoProcedimento.planoId, situacao: planoOdontoProcedimento.situacao, estabelecimentoId: planoOdonto.estabelecimentoId })
      .from(planoOdontoProcedimento)
      .innerJoin(planoOdonto, eq(planoOdonto.id, planoOdontoProcedimento.planoId))
      .where(and(eq(planoOdontoProcedimento.id, procedimentoId), isNull(planoOdonto.excluidoEm)));
    if (!alvo) throw new Error("Procedimento não encontrado");
    if (alvo.estabelecimentoId !== ator.estabelecimentoId) throw new Error("Plano de outro estabelecimento");
    if (!["PREVISTO", "EM_ANDAMENTO"].includes(alvo.situacao)) throw new Error("Procedimento já encerrado");
    const [i] = await tx.update(planoOdontoProcedimento).set({ situacao: "FINALIZADO" }).where(eq(planoOdontoProcedimento.id, procedimentoId)).returning();
    const abertos = await tx.select({ id: planoOdontoProcedimento.id }).from(planoOdontoProcedimento).where(and(eq(planoOdontoProcedimento.planoId, i.planoId), inArray(planoOdontoProcedimento.situacao, ["PREVISTO", "EM_ANDAMENTO"])));
    if (!abertos.length) await tx.update(planoOdonto).set({ situacao: "FINALIZADO", fim: hojeNoFuso(), atualizadoEm: new Date() }).where(eq(planoOdonto.id, i.planoId));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "plano_odonto_procedimento", entidadeId: i.id, acao: "ALTERACAO", antes: { situacao: alvo.situacao }, depois: { situacao: "FINALIZADO" } });
    return i;
  });
}

export const denteSchema = z.object({
  planoId: z.uuid(),
  dente: z.coerce.number().int().refine(denteValido, "Dente inválido (numeração FDI, ex.: 16, 46, 55)"),
  ausente: z.boolean().default(false),
  extraido: z.boolean().default(false),
  extracaoPrevista: z.boolean().default(false),
  raioX: z.boolean().default(false),
  sulcoPigmentado: z.boolean().default(false),
});

/** Grava o estado do dente no odontograma do plano; sem nenhum achado marcado, o dente sai da lista (presente e sem achado). */
export async function registrarDenteOdonto(db: Db, ator: Ator, entrada: z.input<typeof denteSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const { planoId, dente, ...achados } = denteSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [pl] = await tx.select({ id: planoOdonto.id, estabelecimentoId: planoOdonto.estabelecimentoId }).from(planoOdonto).where(and(eq(planoOdonto.id, planoId), isNull(planoOdonto.excluidoEm)));
    if (!pl) throw new Error("Plano não encontrado");
    if (pl.estabelecimentoId !== ator.estabelecimentoId) throw new Error("Plano de outro estabelecimento");
    const [antes] = await tx.select().from(planoOdontoDente).where(and(eq(planoOdontoDente.planoId, planoId), eq(planoOdontoDente.dente, dente)));
    const algum = Object.values(achados).some(Boolean);
    if (algum) await tx.insert(planoOdontoDente).values({ planoId, dente, ...achados }).onConflictDoUpdate({ target: [planoOdontoDente.planoId, planoOdontoDente.dente], set: achados });
    else if (antes) await tx.delete(planoOdontoDente).where(eq(planoOdontoDente.id, antes.id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "plano_odonto_dente", entidadeId: planoId, acao: "ALTERACAO", antes: antes ?? null, depois: algum ? { dente, ...achados } : { dente, removido: true } });
    return { dente, ...achados };
  });
}

const boolOdonto = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).default(false);
const txtOdonto = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

export const anamneseOdontoSchema = z.object({
  cidadaoId: z.uuid(),
  queixaPrincipal: txtOdonto(500),
  historiaDoenca: txtOdonto(1500),
  alergias: txtOdonto(500),
  usoMedicamentos: txtOdonto(500),
  habitos: txtOdonto(500),
  observacao: txtOdonto(1500),
  sangramentoGengival: boolOdonto,
  sensibilidade: boolOdonto,
}).refine(
  (d) => Boolean(d.queixaPrincipal || d.historiaDoenca || d.alergias || d.usoMedicamentos || d.habitos || d.observacao || d.sangramentoGengival || d.sensibilidade),
  { message: "Preencha ao menos um campo da anamnese odontológica", path: ["queixaPrincipal"] },
);

/** Registra a anamnese odontológica estruturada do cidadão (SIGSS tb_odonto_anamnese). */
export async function registrarAnamneseOdonto(db: Db, ator: Ator, entrada: z.input<typeof anamneseOdontoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = anamneseOdontoSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [c] = await tx.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [a] = await tx.insert(odontoAnamnese).values({
      cidadaoId: d.cidadaoId,
      profissionalId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      queixaPrincipal: d.queixaPrincipal ?? null,
      historiaDoenca: d.historiaDoenca ?? null,
      alergias: d.alergias ?? null,
      usoMedicamentos: d.usoMedicamentos ?? null,
      habitos: d.habitos ?? null,
      observacao: d.observacao ?? null,
      sangramentoGengival: d.sangramentoGengival,
      sensibilidade: d.sensibilidade,
    }).returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "odonto_anamnese",
      entidadeId: a.id,
      acao: "INCLUSAO",
      depois: { id: a.id, cidadaoId: d.cidadaoId },
    });
    return a;
  });
}

export async function anamnesesOdontoDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(cidadaoId);
  const itens = await db.select({
    a: odontoAnamnese,
    profissional: usuario.nome,
    unidade: estabelecimento.nome,
  })
    .from(odontoAnamnese)
    .innerJoin(usuario, eq(usuario.id, odontoAnamnese.profissionalId))
    .innerJoin(estabelecimento, eq(estabelecimento.id, odontoAnamnese.estabelecimentoId))
    .where(and(eq(odontoAnamnese.cidadaoId, cidadaoId), isNull(odontoAnamnese.excluidoEm)))
    .orderBy(desc(odontoAnamnese.criadoEm))
    .limit(50);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "odonto_anamnese", entidadeId: cidadaoId, acao: "LEITURA" });
  return itens;
}
