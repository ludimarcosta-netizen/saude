import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, orientacaoAtendimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const orientacaoSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.preprocess(vazio, z.uuid().optional()),
  texto: z.string().trim().min(5, "Descreva as orientações ao paciente (mín. 5 caracteres)").max(4000),
});

/** Registra a folha de orientações médicas/clínicas entregue ao paciente na consulta (SIGSS tb_demais_orientacoes). */
export async function registrarOrientacao(db: Db, ator: Ator, entrada: z.input<typeof orientacaoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = orientacaoSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [c] = await tx.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
    const [o] = await tx.insert(orientacaoAtendimento).values({
      cidadaoId: d.cidadaoId,
      profissionalId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      atendimentoId: d.atendimentoId ?? null,
      texto: d.texto,
    }).returning();
    await tx.insert(auditLog).values({
      usuarioId: ator.usuarioId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: ator.perfil,
      entidade: "orientacao_atendimento",
      entidadeId: o.id,
      acao: "INCLUSAO",
      depois: { id: o.id, cidadaoId: d.cidadaoId },
    });
    return o;
  });
}

export async function orientacoesDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(cidadaoId);
  const itens = await db.select({
    o: orientacaoAtendimento,
    profissional: usuario.nome,
    unidade: estabelecimento.nome,
  })
    .from(orientacaoAtendimento)
    .innerJoin(usuario, eq(usuario.id, orientacaoAtendimento.profissionalId))
    .innerJoin(estabelecimento, eq(estabelecimento.id, orientacaoAtendimento.estabelecimentoId))
    .where(and(eq(orientacaoAtendimento.cidadaoId, cidadaoId), isNull(orientacaoAtendimento.excluidoEm)))
    .orderBy(desc(orientacaoAtendimento.criadoEm))
    .limit(50);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "orientacao_atendimento", entidadeId: cidadaoId, acao: "LEITURA" });
  return itens;
}

export async function orientacaoParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(id);
  const [x] = await db.select({
    o: orientacaoAtendimento,
    paciente: cidadao.nome,
    cpf: cidadao.cpf,
    cns: cidadao.cns,
    profissional: usuario.nome,
    cnsProf: usuario.cns,
    cbo: usuario.cbo,
    unidade: estabelecimento.nome,
    cnes: estabelecimento.cnes,
  })
    .from(orientacaoAtendimento)
    .innerJoin(cidadao, eq(cidadao.id, orientacaoAtendimento.cidadaoId))
    .innerJoin(usuario, eq(usuario.id, orientacaoAtendimento.profissionalId))
    .innerJoin(estabelecimento, eq(estabelecimento.id, orientacaoAtendimento.estabelecimentoId))
    .where(and(eq(orientacaoAtendimento.id, id), isNull(orientacaoAtendimento.excluidoEm)));
  if (!x) throw new Error("Orientação não encontrada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "orientacao_atendimento", entidadeId: id, acao: "LEITURA" });
  return x;
}
