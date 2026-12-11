import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, visitaDomiciliar } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const MOTIVOS_VISITA = {
  CADASTRAMENTO: "Cadastramento/atualização", VISITA_PERIODICA: "Visita periódica", EGRESSO_INTERNACAO: "Egresso de internação", CONTROLE_AMBIENTAL: "Controle ambiental/vetorial",
  CONVITE_ATIV_COLETIVA: "Convite para atividade coletiva", ORIENTACAO: "Orientação/prevenção", OUTROS: "Outros",
  BUSCA_CONSULTA: "Busca ativa: consulta", BUSCA_EXAME: "Busca ativa: exame", BUSCA_VACINA: "Busca ativa: vacina", BUSCA_BOLSA_FAMILIA: "Busca ativa: Bolsa Família",
  ACOMP_GESTANTE: "Gestante", ACOMP_PUERPERA: "Puérpera", ACOMP_RECEM_NASCIDO: "Recém-nascido", ACOMP_CRIANCA: "Criança", ACOMP_DESNUTRICAO: "Pessoa com desnutrição",
  ACOMP_DEFICIENCIA: "Pessoa em reabilitação/deficiência", ACOMP_HIPERTENSAO: "Hipertensão", ACOMP_DIABETES: "Diabetes", ACOMP_ASMA: "Asma", ACOMP_DPOC: "DPOC/enfisema",
  ACOMP_CANCER: "Câncer", ACOMP_DOENCA_CRONICA: "Outra doença crônica", ACOMP_HANSENIASE: "Hanseníase", ACOMP_TUBERCULOSE: "Tuberculose", ACOMP_ACAMADO: "Acamado/domiciliado",
  ACOMP_VULNERABILIDADE: "Vulnerabilidade social", ACOMP_BOLSA_FAMILIA: "Condicionalidades Bolsa Família", ACOMP_SAUDE_MENTAL: "Saúde mental", ACOMP_ALCOOL: "Usuário de álcool",
  ACOMP_DROGAS: "Usuário de drogas", ACOMP_TABAGISTA: "Tabagista", ACOMP_IDOSO: "Pessoa idosa",
} as const;
export type MotivoVisita = keyof typeof MOTIVOS_VISITA;
const chaves = Object.keys(MOTIVOS_VISITA) as [MotivoVisita, ...MotivoVisita[]];

const vazio = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : v);
export const visitaSchema = z.object({
  cidadaoId: z.uuid(),
  dataVisita: z.iso.date().optional(),
  turno: z.preprocess(vazio, z.coerce.number().int().min(1).max(3).optional()),
  desfecho: z.preprocess(vazio, z.coerce.number().int().min(1).max(3).default(1)),
  motivos: z.preprocess((v) => (v === undefined || v === "" ? [] : Array.isArray(v) ? v : [v]), z.array(z.enum(chaves)).max(40)),
  observacao: z.string().trim().max(1000).optional(),
}).refine((d) => d.desfecho !== 1 || d.motivos.length > 0, { message: "Informe ao menos um motivo da visita realizada" });

const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

export async function registrarVisita(db: Db, ator: Ator, entrada: z.input<typeof visitaSchema>) {
  exigir(ator.perfil, "prontuario:escrever");
  const d = visitaSchema.parse(entrada);
  if (d.dataVisita && d.dataVisita > hoje()) throw new Error("Data da visita no futuro");
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c?.ativo) throw new Error("Cidadão inativo ou inexistente");
  return db.transaction(async (tx) => {
    const [v] = await tx.insert(visitaDomiciliar).values({ cidadaoId: d.cidadaoId, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, dataVisita: d.dataVisita ?? hoje(), turno: d.turno ?? null, desfecho: d.desfecho, motivos: [...new Set(d.motivos)], observacao: d.observacao || null }).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visita_domiciliar", entidadeId: v.id, acao: "INCLUSAO", depois: { id: v.id, cidadaoId: d.cidadaoId } });
    return v;
  });
}

export async function visitasDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:ler");
  return db.select().from(visitaDomiciliar).where(and(eq(visitaDomiciliar.cidadaoId, cidadaoId), isNull(visitaDomiciliar.excluidoEm))).orderBy(desc(visitaDomiciliar.dataVisita), desc(visitaDomiciliar.criadoEm)).limit(10);
}
