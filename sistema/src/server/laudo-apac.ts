import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { atendimento, auditLog, cidadao, estabelecimento, laudoApac, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
import { descricoesCid } from "./catalogo-diagnostico";
import { procedimento as buscarProcedimento } from "./sigtap";

const vazio = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const cid = z.preprocess(vazio, z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 inválido").optional());
const proc = z.string().trim().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos");
const qtd = z.coerce.number().int("Quantidade inteira").min(1, "Quantidade mínima 1").max(9999, "Quantidade máxima 9999");

export const laudoApacSchema = z.object({
  cidadaoId: z.uuid(),
  atendimentoId: z.preprocess(vazio, z.uuid().optional()),
  procedimentoPrincipal: proc, quantidadePrincipal: qtd.default(1),
  secundarios: z.array(z.object({ procedimento: proc, quantidade: qtd.default(1) })).max(5, "No máximo 5 procedimentos secundários").default([]),
  cidPrincipal: cid, cidSecundario: cid, cidCausa: cid,
  observacao: z.preprocess(vazio, z.string().trim().max(2000, "Observação: até 2.000 caracteres").optional()),
}).superRefine((v, ctx) => {
  const todos = [v.procedimentoPrincipal, ...v.secundarios.map((s) => s.procedimento)];
  if (new Set(todos).size !== todos.length) ctx.addIssue({ code: "custom", path: ["secundarios"], message: "Procedimento repetido no laudo" });
});

/** Emite o laudo de APAC do paciente: procedimentos existentes na SIGTAP, paciente ativo e, quando informado, atendimento do mesmo paciente na unidade. */
export async function registrarLaudoApac(db: Db, ator: Ator, entrada: z.input<typeof laudoApacSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = laudoApacSchema.parse(entrada);
  for (const c of [d.procedimentoPrincipal, ...d.secundarios.map((s) => s.procedimento)]) if (!(await buscarProcedimento(db, c))) throw new Error(`Procedimento ${c} não existe na tabela SIGTAP carregada`);
  return db.transaction(async (tx) => {
    const [p] = await tx.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!p || !p.ativo) throw new Error("Paciente inativo ou inexistente");
    if (d.atendimentoId) {
      const [a] = await tx.select({ id: atendimento.id }).from(atendimento).where(and(eq(atendimento.id, d.atendimentoId), eq(atendimento.cidadaoId, d.cidadaoId), eq(atendimento.estabelecimentoId, ator.estabelecimentoId)));
      if (!a) throw new Error("Atendimento não encontrado para este paciente");
    }
    const [l] = await tx.insert(laudoApac).values({ cidadaoId: d.cidadaoId, estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, atendimentoId: d.atendimentoId ?? null,
      procedimentoPrincipal: d.procedimentoPrincipal, quantidadePrincipal: d.quantidadePrincipal, secundarios: d.secundarios, cidPrincipal: d.cidPrincipal ?? null, cidSecundario: d.cidSecundario ?? null,
      cidCausa: d.cidCausa ?? null, observacao: d.observacao ?? null }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "laudo_apac", entidadeId: l.id, acao: "INCLUSAO", depois: { id: l.id, cidadaoId: d.cidadaoId, procedimento: d.procedimentoPrincipal } });
    return l;
  });
}

export async function laudosApacDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(cidadaoId);
  return db.select().from(laudoApac).where(and(eq(laudoApac.cidadaoId, cidadaoId), eq(laudoApac.estabelecimentoId, ator.estabelecimentoId), isNull(laudoApac.excluidoEm))).orderBy(desc(laudoApac.criadoEm)).limit(50);
}

/** Dados do laudo para impressão, com os nomes dos procedimentos. Leitura auditada. */
export async function laudoApacParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(id);
  const [x] = await db.select({ l: laudoApac, paciente: cidadao.nome, nascimento: cidadao.nascimento, sexo: cidadao.sexo, nomeMae: cidadao.nomeMae, cns: cidadao.cns, cpf: cidadao.cpf, logradouro: cidadao.logradouro, numeroEnd: cidadao.numero, bairro: cidadao.bairro,
      unidade: estabelecimento.nome, cnes: estabelecimento.cnes, profissional: usuario.nome, cnsProf: usuario.cns, cbo: usuario.cbo })
    .from(laudoApac).innerJoin(cidadao, eq(cidadao.id, laudoApac.cidadaoId)).innerJoin(estabelecimento, eq(estabelecimento.id, laudoApac.estabelecimentoId)).innerJoin(usuario, eq(usuario.id, laudoApac.profissionalId))
    .where(and(eq(laudoApac.id, id), eq(laudoApac.estabelecimentoId, ator.estabelecimentoId), isNull(laudoApac.excluidoEm)));
  if (!x) throw new Error("Laudo não encontrado");
  const codigos = [x.l.procedimentoPrincipal, ...x.l.secundarios.map((s) => s.procedimento)];
  const nomes = new Map<string, string>();
  for (const c of codigos) nomes.set(c, (await buscarProcedimento(db, c))?.nome ?? "");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "laudo_apac", entidadeId: id, acao: "LEITURA", depois: { impresso: "laudo_apac" } });
  const cidNomes = await descricoesCid(db, [x.l.cidPrincipal, x.l.cidSecundario, x.l.cidCausa]);
  return { ...x, nomes, cidNomes };
}
