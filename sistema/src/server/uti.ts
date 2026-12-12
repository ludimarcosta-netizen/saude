import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, internacao, leito, utiEscore } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

/** Faixas válidas de cada escala de gravidade. */
export const ESCALAS = { SOFA: [0, 24], APACHE2: [0, 71], GLASGOW: [3, 15] } as const;
export const escoreSchema = z.object({ internacaoId: z.uuid(), tipo: z.enum(["SOFA", "APACHE2", "GLASGOW"]), valor: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.coerce.number("Informe o valor do escore").int()) });

export async function registrarEscore(db: Db, ator: Ator, entrada: z.input<typeof escoreSchema>) {
  exigir(ator.perfil, "uti:escore");
  const d = escoreSchema.parse(entrada);
  const [min, max] = ESCALAS[d.tipo];
  if (d.valor < min || d.valor > max) throw new Error(`${d.tipo} deve estar entre ${min} e ${max}`);
  const [i] = await db.select({ id: internacao.id, tipo: leito.tipo }).from(internacao).innerJoin(leito, eq(leito.id, internacao.leitoId))
    .where(and(eq(internacao.id, d.internacaoId), eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"), isNull(internacao.excluidoEm)));
  if (!i) throw new Error("Internação ativa não encontrada neste estabelecimento");
  if (i.tipo !== "UTI") throw new Error("Escores de gravidade só se registram para pacientes em leito de UTI");
  const [r] = await db.insert(utiEscore).values({ ...d, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "uti_escore", entidadeId: r.id, acao: "INCLUSAO", depois: { tipo: d.tipo, valor: d.valor } });
  return r;
}

/** Pacientes em leitos de UTI com o último escore de cada escala. */
export async function painelUti(db: Db, ator: Ator) {
  exigir(ator.perfil, "internacao:ler");
  const rows = await db.select({ i: internacao, l: leito, paciente: cidadao.nome }).from(internacao)
    .innerJoin(leito, eq(leito.id, internacao.leitoId)).innerJoin(cidadao, eq(cidadao.id, internacao.cidadaoId))
    .where(and(eq(internacao.estabelecimentoId, ator.estabelecimentoId), eq(internacao.status, "INTERNADO"), eq(leito.tipo, "UTI"), isNull(internacao.excluidoEm))).orderBy(asc(leito.codigo));
  const es = rows.length ? await db.select().from(utiEscore).where(inArray(utiEscore.internacaoId, rows.map((r) => r.i.id))).orderBy(desc(utiEscore.registradoEm)) : [];
  const ultimos = new Map<string, Record<string, number>>();
  for (const e of es) { const u = ultimos.get(e.internacaoId) ?? {}; if (!(e.tipo in u)) u[e.tipo] = e.valor; ultimos.set(e.internacaoId, u); }
  const out = rows.map((r) => ({ internacaoId: r.i.id, leito: r.l.codigo, paciente: r.paciente, ultimo: ultimos.get(r.i.id) ?? {} }));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "uti", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return out;
}
