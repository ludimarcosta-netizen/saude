import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, riscoSaudeBucal } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";
export { BLOCOS_BUCAL } from "@/lib/domain/risco-bucal-blocos";

/** Critérios da edição 3 do formulário do SIGSS; a resposta de cada um vale de 0 a 3 pontos (a soma é o total). */
export const CRITERIOS_BUCAL = [
  ["condicao_cronica", "Condição crônica"], ["deficien_intelectual", "Deficiência intelectual"], ["acamado", "Acamado"],
  ["deleterios", "Hábitos deletérios"], ["exposicao_solar", "Exposição solar"], ["higie_dent_fluoretado", "Higiene com dentifrício fluoretado"], ["higiene_supervisionada", "Higiene supervisionada"],
  ["ingerir_cariogenicos", "Ingestão de alimentos cariogênicos"], ["usa_droga_alcool", "Uso de droga, álcool ou tabaco"], ["usa_fio_dental", "Uso de fio dental"], ["utl_chupeta_adocada", "Chupeta adoçada"],
  ["utl_servico_odonto", "Utilização de serviço odontológico"], ["biofilme_visivel", "Biofilme visível"], ["dente_mobilidade", "Dente com mobilidade"], ["denticao_funcional", "Dentição funcional"],
  ["fator_biofilme", "Fator retentivo de biofilme"], ["gengivite", "Gengivite"], ["lesao_bucal", "Lesão bucal"], ["lesao_carie_ativa", "Lesão de cárie ativa"], ["ma_formacao_dental", "Má-formação dental"],
  ["escolaridade_responsavel", "Escolaridade do responsável"], ["escova_dental", "Possui escova dental"], ["origem_agua", "Origem da água"], ["renda_familiar", "Renda familiar"],
] as const;
const CHAVES = CRITERIOS_BUCAL.map((c) => c[0]);


/** Corte observado nos 692 registros do SIGSS: baixo 0–5, médio 6–14, alto 15 ou mais (crianças de 0 a 5 anos: alto a partir de 13). */
export function classificarRiscoBucal(criterios: Record<string, number>, crianca: boolean) {
  const pontos = CHAVES.reduce((a, k) => a + (criterios[k] ?? 0), 0);
  const corteAlto = crianca ? 13 : 15;
  return { pontos, risco: pontos <= 5 ? "BAIXO" : pontos >= corteAlto ? "ALTO" : "MEDIO" } as const;
}

const schema = z.object({ cidadaoId: z.uuid(), criterios: z.record(z.string(), z.coerce.number().int().min(0).max(3)).refine((c) => Object.keys(c).every((k) => CHAVES.includes(k as never)), "Critério desconhecido") });
const hojeBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

export async function registrarRiscoBucal(db: Db, ator: Ator, entrada: z.input<typeof schema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = schema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo, nascimento: cidadao.nascimento }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Paciente inativo ou inexistente");
  const hoje = new Date(`${hojeBr()}T12:00:00Z`), n = new Date(`${c.nascimento}T12:00:00Z`);
  const crianca = hoje.getUTCFullYear() - n.getUTCFullYear() - (hoje < new Date(Date.UTC(hoje.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())) ? 1 : 0) < 6;
  const { pontos, risco } = classificarRiscoBucal(d.criterios, crianca);
  const [r] = await db.insert(riscoSaudeBucal).values({ cidadaoId: d.cidadaoId, estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId, criterios: d.criterios, pontos, risco, crianca }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "risco_saude_bucal", entidadeId: r.id, acao: "INCLUSAO", depois: { id: r.id, cidadaoId: d.cidadaoId, pontos, risco } });
  return r;
}

export async function riscosBucaisDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(riscoSaudeBucal).where(and(eq(riscoSaudeBucal.cidadaoId, cidadaoId), isNull(riscoSaudeBucal.excluidoEm))).orderBy(desc(riscoSaudeBucal.criadoEm));
}
