import { and, asc, desc, eq, gte, ilike, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, listaEspera } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const TIPOS = { ENC: "Encaminhamento", EXA: "Exame", APA: "Procedimento (alta complexidade)" } as const;
export const SITUACOES = { ESP: "Aguardando", AGD: "Agendado", FIN: "Finalizado", EXC: "Excluído" } as const;
const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
const txt = (n: number) => z.preprocess(vazio, z.string().trim().max(n).optional());
export const esperaSchema = z.object({
  cidadaoId: z.uuid("Escolha o paciente"),
  tipo: z.enum(["ENC", "EXA", "APA"]).default("ENC"),
  gravidade: z.coerce.number().int().min(1).max(5).default(1),
  cbo: z.preprocess(vazio, z.string().trim().regex(/^\d{6}$/, "CBO tem 6 dígitos").optional()),
  cboNome: txt(120), profissionalDestino: txt(120), procedimento: txt(120),
  cid10: z.preprocess(vazio, z.string().trim().toUpperCase().regex(/^[A-Z]\d{2,3}$/, "CID inválido").optional()),
  dataProvavel: z.preprocess(vazio, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida").optional()),
  motivoReferencia: txt(500), justificativa: txt(1000), sintomas: txt(1000), resultadosProvas: txt(1000), observacao: txt(1000),
});

export async function incluirNaLista(db: Db, ator: Ator, entrada: z.input<typeof esperaSchema>) {
  exigir(ator.perfil, "regulacao:solicitar");
  const d = esperaSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  const [ja] = await db.select({ id: listaEspera.id }).from(listaEspera).where(and(eq(listaEspera.cidadaoId, d.cidadaoId), eq(listaEspera.estabelecimentoId, ator.estabelecimentoId), eq(listaEspera.tipo, d.tipo), eq(listaEspera.situacao, "ESP"),
    d.cbo ? eq(listaEspera.cbo, d.cbo) : isNull(listaEspera.cbo), isNull(listaEspera.excluidoEm)));
  if (ja) throw new Error("Paciente já aguarda este item na lista de espera");
  const [x] = await db.insert(listaEspera).values({ ...d, cbo: d.cbo ?? null, cboNome: d.cboNome ?? null, profissionalDestino: d.profissionalDestino ?? null, procedimento: d.procedimento ?? null, cid10: d.cid10 ?? null, dataProvavel: d.dataProvavel ?? null,
    motivoReferencia: d.motivoReferencia ?? null, justificativa: d.justificativa ?? null, sintomas: d.sintomas ?? null, resultadosProvas: d.resultadosProvas ?? null, observacao: d.observacao ?? null,
    estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "lista_espera", entidadeId: x.id, acao: "INCLUSAO", depois: { protocolo: x.protocolo, tipo: x.tipo } });
  return x;
}

const encerramento = z.object({ motivo: z.string().trim().min(3, "Informe o motivo").max(120), justificativa: z.string().trim().min(3, "Informe a justificativa").max(500) });
async function mudar(db: Db, ator: Ator, id: string, de: string[], para: "AGD" | "FIN" | "EXC", extra: { motivo?: string; justificativa?: string } = {}) {
  exigir(ator.perfil, "regulacao:regular");
  z.uuid().parse(id);
  const enc = para === "AGD" ? null : encerramento.parse(extra);
  const [antes] = await db.select({ s: listaEspera.situacao }).from(listaEspera).where(and(eq(listaEspera.id, id), eq(listaEspera.estabelecimentoId, ator.estabelecimentoId), isNull(listaEspera.excluidoEm)));
  if (!antes || !de.includes(antes.s)) throw new Error("Registro não encontrado ou em situação que não permite a ação");
  const [x] = await db.update(listaEspera).set({ situacao: para, atualizadoEm: new Date(), ...(enc ? { motivoEncerramento: enc.motivo, justificativaEncerramento: enc.justificativa, encerradoEm: new Date() } : {}) })
    .where(and(eq(listaEspera.id, id), eq(listaEspera.situacao, antes.s))).returning();
  if (!x) throw new Error("Registro alterado por outra pessoa; atualize a página");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "lista_espera", entidadeId: id, acao: "ALTERACAO", antes: { situacao: antes.s }, depois: { situacao: para, ...(enc ?? {}) } });
  return x;
}
export const marcarAgendado = (db: Db, ator: Ator, id: string) => mudar(db, ator, id, ["ESP"], "AGD");
export const finalizarEspera = (db: Db, ator: Ator, id: string, motivo: string, justificativa: string) => mudar(db, ator, id, ["ESP", "AGD"], "FIN", { motivo, justificativa });
export const excluirDaLista = (db: Db, ator: Ator, id: string, motivo: string, justificativa: string) => mudar(db, ator, id, ["ESP", "AGD"], "EXC", { motivo, justificativa });

export type FiltroEspera = { protocolo?: string; tipo?: string; situacao?: string; q?: string; cbo?: string; de?: string; ate?: string };
/** Lista com a posição de cada aguardando na sua especialidade (maior gravidade primeiro; empate pela entrada mais antiga). */
export async function listarEspera(db: Db, ator: Ator, f: FiltroEspera = {}) {
  exigir(ator.perfil, "regulacao:ler");
  const cond = [eq(listaEspera.estabelecimentoId, ator.estabelecimentoId), isNull(listaEspera.excluidoEm)];
  if (f.situacao && f.situacao in SITUACOES) cond.push(eq(listaEspera.situacao, f.situacao)); else if (!f.situacao) cond.push(eq(listaEspera.situacao, "ESP"));
  if (f.tipo && f.tipo in TIPOS) cond.push(eq(listaEspera.tipo, f.tipo));
  if (f.cbo && /^\d{6}$/.test(f.cbo)) cond.push(eq(listaEspera.cbo, f.cbo));
  if (f.protocolo && /^\d{1,9}$/.test(f.protocolo)) cond.push(eq(listaEspera.protocolo, Number(f.protocolo)));
  if (f.de && /^\d{4}-\d{2}-\d{2}$/.test(f.de)) cond.push(gte(listaEspera.criadoEm, new Date(`${f.de}T00:00:00-03:00`)));
  if (f.ate && /^\d{4}-\d{2}-\d{2}$/.test(f.ate)) cond.push(lt(listaEspera.criadoEm, new Date(new Date(`${f.ate}T00:00:00-03:00`).getTime() + 86400000)));
  if (f.q?.trim()) cond.push(ilike(cidadao.nome, `%${f.q.trim().replace(/[%_\\]/g, "")}%`));
  const [itens, fila] = await Promise.all([
    db.select({ e: listaEspera, nome: cidadao.nome }).from(listaEspera).innerJoin(cidadao, eq(cidadao.id, listaEspera.cidadaoId)).where(and(...cond)).orderBy(desc(listaEspera.gravidade), asc(listaEspera.criadoEm)).limit(300),
    // a posição vale sobre todos os aguardando da mesma unidade, tipo e especialidade, não só sobre o que o filtro mostra
    db.select({ id: listaEspera.id, tipo: listaEspera.tipo, cbo: listaEspera.cbo }).from(listaEspera)
      .where(and(eq(listaEspera.estabelecimentoId, ator.estabelecimentoId), eq(listaEspera.situacao, "ESP"), isNull(listaEspera.excluidoEm))).orderBy(desc(listaEspera.gravidade), asc(listaEspera.criadoEm)),
  ]);
  const contador = new Map<string, number>(), pos = new Map<string, number>();
  for (const x of fila) { const k = `${x.tipo}|${x.cbo ?? ""}`; const n = (contador.get(k) ?? 0) + 1; contador.set(k, n); pos.set(x.id, n); }
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "lista_espera", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return itens.map((x) => ({ ...x, posicao: pos.get(x.e.id) ?? null }));
}
