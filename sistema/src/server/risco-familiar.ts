import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, domicilio, familia, riscoFamiliar } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

const n = z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().int().min(0).max(30));
export const riscoFamiliarSchema = z.object({
  familiaId: z.uuid(),
  acamados: n, deficientesFisicos: n, deficientesMentais: n, desnutricao: n, dependentesQuimicos: n, desempregados: n,
  analfabetos: n, menoresSeisMeses: n, maioresSetentaAnos: n, hipertensos: n, diabeticos: n, moradoresPorComodo: n,
  baixaCondicaoSaneamento: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
});
type Fatores = Omit<z.output<typeof riscoFamiliarSchema>, "familiaId">;

/** Mesma regra da tela do SIGSS: peso 3 (acamado, deficiências, desnutrição), 2 (dependência química, desemprego), 1 (demais) e saneamento = 3. */
export function calcularRiscoFamiliar(f: Fatores): { escore: number; risco: "R1" | "R2" | "R3" } {
  const comodo = f.moradoresPorComodo === 0 ? 0 : f.moradoresPorComodo === 1 ? 2 : 3;
  const escore = (f.baixaCondicaoSaneamento ? 3 : 0) + comodo
    + 3 * (f.acamados + f.deficientesFisicos + f.deficientesMentais + f.desnutricao)
    + 2 * (f.dependentesQuimicos + f.desempregados)
    + f.analfabetos + f.menoresSeisMeses + f.maioresSetentaAnos + f.hipertensos + f.diabeticos;
  return { escore, risco: escore <= 6 ? "R1" : escore <= 8 ? "R2" : "R3" };
}

export async function registrarRiscoFamiliar(db: Db, ator: Ator, entrada: z.input<typeof riscoFamiliarSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const { familiaId, ...f } = riscoFamiliarSchema.parse(entrada);
  const [x] = await db.select({ id: familia.id }).from(familia).innerJoin(domicilio, eq(domicilio.id, familia.domicilioId))
    .where(and(eq(familia.id, familiaId), eq(domicilio.estabelecimentoId, ator.estabelecimentoId)));
  if (!x) throw new Error("Família não encontrada neste estabelecimento");
  const c = calcularRiscoFamiliar(f);
  const data = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const [r] = await db.insert(riscoFamiliar).values({ familiaId, data, ...f, ...c, registradoPorId: ator.usuarioId }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "risco_familiar", entidadeId: r.id, acao: "INCLUSAO", depois: { familiaId, ...c } });
  return r;
}

export async function historicoRiscoFamiliar(db: Db, ator: Ator, familiaId: string) {
  exigir(ator.perfil, "cidadao:ler");
  return db.select().from(riscoFamiliar).innerJoin(familia, eq(familia.id, riscoFamiliar.familiaId)).innerJoin(domicilio, eq(domicilio.id, familia.domicilioId))
    .where(and(eq(riscoFamiliar.familiaId, familiaId), eq(domicilio.estabelecimentoId, ator.estabelecimentoId))).orderBy(desc(riscoFamiliar.criadoEm)).then((l) => l.map((x) => x.risco_familiar));
}
