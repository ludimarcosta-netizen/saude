import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, consumoAlimentar } from "@/db/schema";
import { faixaPorIdade, validarRespostas } from "@/lib/integracoes/esus/consumo-alimentar";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const consumoSchema = z.object({
  cidadaoId: z.uuid(),
  data: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida").optional()),
  localAtendimento: z.coerce.number().int().min(1, "Local inválido").max(10, "Local inválido").default(1),
  respostas: z.array(z.object({ pergunta: z.coerce.number().int().min(0).max(99), resposta: z.coerce.number().int().min(0).max(10).optional(), multipla: z.array(z.coerce.number().int().min(0).max(10)).max(10).optional() })).max(30),
});

/** Registra os marcadores de consumo alimentar do paciente; a faixa etária vem da idade na data e as respostas são conferidas contra as perguntas dela. Um por paciente por dia. */
export async function registrarConsumoAlimentar(db: Db, ator: Ator, entrada: z.input<typeof consumoSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = consumoSchema.parse(entrada);
  const data = d.data ?? hojeBr();
  if (data > hojeBr()) throw new Error("Data da ficha no futuro");
  const [c] = await db.select({ nascimento: cidadao.nascimento, ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Paciente inativo ou inexistente");
  const faixa = faixaPorIdade(c.nascimento, data);
  const erros = validarRespostas(faixa, d.respostas);
  if (erros.length) throw new Error(`Respostas inválidas: ${erros.join("; ")}`);
  try {
    const [x] = await db.insert(consumoAlimentar).values({ cidadaoId: d.cidadaoId, estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, data, faixa, localAtendimento: d.localAtendimento, respostas: d.respostas }).returning();
    await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "consumo_alimentar", entidadeId: x.id, acao: "INCLUSAO", depois: { id: x.id, cidadaoId: d.cidadaoId, faixa, data } });
    return x;
  } catch (e) {
    if ((e as { code?: string; cause?: { code?: string } }).code === "23505" || (e as { cause?: { code?: string } }).cause?.code === "23505") throw new Error("Já existe uma ficha de consumo alimentar deste paciente nesta data");
    throw e;
  }
}

export async function consumoAlimentarDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  z.uuid().parse(cidadaoId);
  return db.select().from(consumoAlimentar).where(and(eq(consumoAlimentar.cidadaoId, cidadaoId), isNull(consumoAlimentar.excluidoEm))).orderBy(desc(consumoAlimentar.data)).limit(20);
}
