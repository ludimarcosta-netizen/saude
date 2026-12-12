import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, passageiroViagem, usuario, veiculo, viagem } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const vazio = (v: unknown) => (v === "" || v == null ? undefined : v);
const opt = <T extends z.ZodType>(s: T) => z.preprocess(vazio, s.optional());
const placa = z.string().trim().toUpperCase().regex(/^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/, "Placa inválida (ex.: ABC1D23)").transform((p) => p.replace("-", ""));
export const veiculoSchema = z.object({ placa, modelo: z.string().trim().min(2, "Informe o modelo").max(80), ano: opt(z.coerce.number().int().min(1950).max(2100)), lugares: opt(z.coerce.number().int().min(1).max(60)), terceirizado: z.coerce.boolean().default(false), observacao: opt(z.string().trim().max(300)) });
export const viagemSchema = z.object({
  veiculoId: z.uuid(), motoristaId: opt(z.uuid()), localSaida: z.string().trim().min(2).max(120), destino: z.string().trim().min(2).max(120),
  dataSaida: z.iso.date(), horaSaida: opt(z.string().regex(/^\d{2}:\d{2}$/)), dataRetorno: opt(z.iso.date()),
  kmSaida: opt(z.coerce.number().int().min(0)), kmRetorno: opt(z.coerce.number().int().min(0)), observacao: opt(z.string().trim().max(300)),
  passageiros: z.array(z.object({ cidadaoId: z.uuid(), acompanhante: z.coerce.boolean().default(false) })).default([]),
}).refine((d) => !d.dataRetorno || d.dataRetorno >= d.dataSaida, { message: "Retorno antes da saída" })
  .refine((d) => d.kmSaida == null || d.kmRetorno == null || d.kmRetorno >= d.kmSaida, { message: "Km de retorno menor que o de saída" });

export async function cadastrarVeiculo(db: Db, ator: Ator, entrada: z.input<typeof veiculoSchema>) {
  exigir(ator.perfil, "regulacao:regular");
  const d = veiculoSchema.parse(entrada);
  try {
    const [v] = await db.insert(veiculo).values({ ...d, ano: d.ano ?? null, lugares: d.lugares ?? null, observacao: d.observacao ?? null }).returning();
    await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "veiculo", entidadeId: v.id, acao: "INCLUSAO", depois: { placa: v.placa } });
    return v;
  } catch { throw new Error("Já existe veículo com esta placa"); }
}
export async function alternarVeiculo(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "regulacao:regular");
  z.uuid().parse(id);
  const [v] = await db.select().from(veiculo).where(and(eq(veiculo.id, id), isNull(veiculo.excluidoEm)));
  if (!v) throw new Error("Veículo não encontrado");
  await db.update(veiculo).set({ ativo: !v.ativo, atualizadoEm: new Date() }).where(eq(veiculo.id, id));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "veiculo", entidadeId: id, acao: "ALTERACAO", antes: { ativo: v.ativo }, depois: { ativo: !v.ativo } });
}
export async function listarVeiculos(db: Db, ator: Ator) {
  exigir(ator.perfil, "regulacao:ler");
  return db.select().from(veiculo).where(isNull(veiculo.excluidoEm)).orderBy(desc(veiculo.ativo), asc(veiculo.placa));
}

export async function registrarViagem(db: Db, ator: Ator, entrada: z.input<typeof viagemSchema>) {
  exigir(ator.perfil, "regulacao:regular");
  const d = viagemSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [v] = await tx.select().from(veiculo).where(and(eq(veiculo.id, d.veiculoId), isNull(veiculo.excluidoEm)));
    if (!v || !v.ativo) throw new Error("Veículo inexistente ou inativo");
    if (v.lugares && d.passageiros.filter((p) => !p.acompanhante).length + d.passageiros.filter((p) => p.acompanhante).length > v.lugares) throw new Error(`O veículo tem ${v.lugares} lugares`);
    const ids = d.passageiros.map((p) => p.cidadaoId);
    if (new Set(ids).size !== ids.length) throw new Error("Passageiro repetido");
    if (ids.length) { const ok = await tx.select({ id: cidadao.id }).from(cidadao).where(and(inArray(cidadao.id, ids), eq(cidadao.ativo, true), isNull(cidadao.excluidoEm))); if (ok.length !== ids.length) throw new Error("Passageiro inativo ou inexistente"); }
    const { passageiros, ...resto } = d;
    const [x] = await tx.insert(viagem).values({ ...resto, motoristaId: d.motoristaId ?? null, horaSaida: d.horaSaida ?? null, dataRetorno: d.dataRetorno ?? null, kmSaida: d.kmSaida ?? null, kmRetorno: d.kmRetorno ?? null, observacao: d.observacao ?? null, estabelecimentoId: ator.estabelecimentoId }).returning();
    if (passageiros.length) await tx.insert(passageiroViagem).values(passageiros.map((p) => ({ viagemId: x.id, cidadaoId: p.cidadaoId, acompanhante: p.acompanhante })));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "viagem", entidadeId: x.id, acao: "INCLUSAO", depois: { veiculoId: d.veiculoId, destino: d.destino, passageiros: passageiros.length } });
    return x;
  });
}

export async function listarViagens(db: Db, ator: Ator) {
  exigir(ator.perfil, "regulacao:ler");
  const vs = await db.select({ v: viagem, placa: veiculo.placa, modelo: veiculo.modelo, motorista: usuario.nome }).from(viagem)
    .innerJoin(veiculo, eq(veiculo.id, viagem.veiculoId)).leftJoin(usuario, eq(usuario.id, viagem.motoristaId))
    .where(and(eq(viagem.estabelecimentoId, ator.estabelecimentoId), isNull(viagem.excluidoEm))).orderBy(desc(viagem.dataSaida)).limit(100);
  const ps = vs.length ? await db.select({ viagemId: passageiroViagem.viagemId, nome: cidadao.nome, acompanhante: passageiroViagem.acompanhante }).from(passageiroViagem).innerJoin(cidadao, eq(cidadao.id, passageiroViagem.cidadaoId)).where(inArray(passageiroViagem.viagemId, vs.map((x) => x.v.id))) : [];
  return vs.map((x) => ({ ...x, passageiros: ps.filter((p) => p.viagemId === x.v.id) }));
}
