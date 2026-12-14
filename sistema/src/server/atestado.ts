import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, atestado, cidadao, estabelecimento, usuario } from "@/db/schema";
import { hojeNoFuso } from "@/lib/domain/data-hora";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const TIPOS_ATESTADO = ["AFASTAMENTO", "COMPARECIMENTO", "SANIDADE", "LICENCA_MATERNIDADE", "ISOLAMENTO"] as const;
export const ROTULO_ATESTADO: Record<(typeof TIPOS_ATESTADO)[number], string> = {
  AFASTAMENTO: "Atestado de afastamento", COMPARECIMENTO: "Declaração de comparecimento", SANIDADE: "Atestado de sanidade física e mental",
  LICENCA_MATERNIDADE: "Atestado de licença-maternidade", ISOLAMENTO: "Atestado de isolamento",
};
const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
const hora = z.preprocess(vazio, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM)").optional());

export const atestadoSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.preprocess(vazio, z.uuid().optional()),
  tipo: z.enum(TIPOS_ATESTADO),
  dias: z.preprocess(vazio, z.coerce.number().int().min(1).max(365).optional()),
  dataInicial: z.preprocess(vazio, z.iso.date().optional()),
  horaInicial: hora, horaFinal: hora,
  cid: z.preprocess(vazio, z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID inválido").optional()),
  mostrarCid: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
  apto: z.preprocess((v) => (v === "" || v == null ? undefined : v === true || v === "true" || v === "on"), z.boolean().optional()),
  acompanhante: z.preprocess(vazio, z.string().trim().max(120).optional()),
  observacao: z.preprocess(vazio, z.string().trim().max(500).optional()),
});

const somar = (dia: string, n: number) => new Date(new Date(`${dia}T12:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

/** Emite atestado/declaração. O fim é calculado como no SIGSS (afastamento/isolamento: retorno = início + dias; maternidade: início + dias - 1); CID só é gravado quando o paciente autoriza a impressão. */
export async function emitirAtestado(db: Db, ator: Ator, entrada: z.input<typeof atestadoSchema>) {
  const d = atestadoSchema.parse(entrada);
  if (d.tipo === "COMPARECIMENTO") exigir(ator.perfil, "prontuario:escrever");
  else exigir(ator.perfil, "prescricao:escrever");
  const precisaDias = d.tipo === "AFASTAMENTO" || d.tipo === "ISOLAMENTO" || d.tipo === "LICENCA_MATERNIDADE";
  if (precisaDias && !d.dias) throw new Error("Informe o número de dias");
  if (d.tipo === "LICENCA_MATERNIDADE" && ![120, 180].includes(d.dias!)) throw new Error("Licença-maternidade: 120 ou 180 dias");
  if (d.tipo === "SANIDADE" && d.apto === undefined) throw new Error("Informe se o paciente está apto");
  if (d.mostrarCid && !d.cid) throw new Error("Informe o CID para imprimi-lo");
  if (d.horaInicial && d.horaFinal && d.horaFinal < d.horaInicial) throw new Error("Hora final antes da inicial");
  const inicio = d.dataInicial ?? hojeNoFuso();
  const [c] = await db.select().from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Paciente inativo ou inexistente");
  return db.transaction(async (tx) => {
    const [a] = await tx.insert(atestado).values({
      cidadaoId: d.cidadaoId, atendimentoId: d.atendimentoId ?? null, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, tipo: d.tipo,
      dias: precisaDias ? d.dias : null, dataInicial: inicio, dataFinal: precisaDias ? somar(inicio, d.tipo === "LICENCA_MATERNIDADE" ? d.dias! - 1 : d.dias!) : null, // afastamento/isolamento: data de retorno (como no SIGSS); maternidade: último dia de licença
      horaInicial: d.tipo === "COMPARECIMENTO" ? d.horaInicial ?? null : null, horaFinal: d.tipo === "COMPARECIMENTO" ? d.horaFinal ?? null : null,
      cid: d.mostrarCid ? d.cid : null, mostrarCid: d.mostrarCid, apto: d.tipo === "SANIDADE" ? d.apto : null,
      acompanhante: d.tipo === "COMPARECIMENTO" ? d.acompanhante ?? null : null, observacao: d.observacao ?? null,
    }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "atestado", entidadeId: a.id, acao: "INCLUSAO", depois: { id: a.id, cidadaoId: d.cidadaoId, tipo: d.tipo, dias: a.dias } });
    return a;
  });
}

export async function atestadosDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(atestado).where(and(eq(atestado.cidadaoId, cidadaoId), isNull(atestado.excluidoEm))).orderBy(desc(atestado.criadoEm)).limit(30);
}

/** Dados para a impressão: paciente, profissional e unidade do documento. Cada impressão é auditada (acesso a dado de saúde). */
export async function atestadoParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(id);
  const [r] = await db.select({ a: atestado, paciente: cidadao.nome, cpf: cidadao.cpf, cns: cidadao.cns, nascimento: cidadao.nascimento, logradouro: cidadao.logradouro, numeroEnd: cidadao.numero, bairro: cidadao.bairro, profissional: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(atestado).innerJoin(cidadao, eq(cidadao.id, atestado.cidadaoId)).innerJoin(usuario, eq(usuario.id, atestado.profissionalId)).innerJoin(estabelecimento, eq(estabelecimento.id, atestado.estabelecimentoId))
    .where(and(eq(atestado.id, id), eq(atestado.estabelecimentoId, ator.estabelecimentoId), isNull(atestado.excluidoEm)));
  if (!r) throw new Error("Atestado não encontrado");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "atestado", entidadeId: id, acao: "LEITURA" });
  return r;
}
