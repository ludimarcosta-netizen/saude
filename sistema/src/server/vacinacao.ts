import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, envioIntegracao, estabelecimento, usuario, vacinacao } from "@/db/schema";
import { montarBundleImunizacao, rndsImunizacao } from "@/lib/integracoes/rnds/imunizacao";
import { enviarRia, montarBundleRia } from "@/lib/integracoes/rnds/ria";
import { modoAtual } from "@/lib/integracoes/tipos";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const vacinaSchema = z.object({
  cidadaoId: z.uuid(),
  imunobiologico: z.string().trim().min(1),
  dose: z.string().trim().min(1),
  lote: z.string().trim().min(1),
  aplicadaEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fabricante: z.string().trim().optional(),
  validadeLote: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("").transform(() => undefined)),
  estrategia: z.string().trim().optional(),
  grupoAtendimento: z.string().trim().optional(),
  localAplicacao: z.string().trim().optional(),
  viaAdministracao: z.string().trim().optional(),
  condicaoMaternal: z.string().trim().optional(),
  proximaDose: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data da próxima dose inválida").optional().or(z.literal("").transform(() => undefined)),
}).refine((v) => !v.proximaDose || v.proximaDose > v.aplicadaEm, { message: "A próxima dose deve ser depois da data de aplicação", path: ["proximaDose"] });

/**
 * Registra a dose e tenta enviá-la à RNDS. O registro clínico nunca se perde se o envio falhar:
 * o envio fica em `envio_integracao` com status ERRO/PENDENTE para reenvio.
 */
export async function registrarVacina(db: Db, ator: Ator, entrada: z.input<typeof vacinaSchema>) {
  exigir(ator.perfil, "vacina:registrar");
  const v = vacinaSchema.parse(entrada);

  const [pac] = await db.select().from(cidadao).where(and(eq(cidadao.id, v.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!pac || !pac.ativo) throw new Error("Cidadão inativo ou inexistente: registro bloqueado");
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const [prof] = await db.select().from(usuario).where(eq(usuario.id, ator.usuarioId));

  const dose = await db.transaction(async (tx) => {
    const [d] = await tx
      .insert(vacinacao)
      .values({ cidadaoId: pac.id, estabelecimentoId: est.id, imunobiologico: v.imunobiologico, dose: v.dose, lote: v.lote, aplicadaEm: v.aplicadaEm,
        fabricante: v.fabricante || null, validadeLote: v.validadeLote ?? null, estrategia: v.estrategia || null, grupoAtendimento: v.grupoAtendimento || null,
        localAplicacao: v.localAplicacao || null, viaAdministracao: v.viaAdministracao || null, condicaoMaternal: v.condicaoMaternal || null, proximaDose: v.proximaDose ?? null })
      .returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "vacinacao", entidadeId: d.id, acao: "INCLUSAO", depois: d });
    return d;
  });

  const modo = modoAtual();
  const faltas = [!pac.cns && "CNS do paciente", !prof?.cns && "CNS do profissional"].filter(Boolean);
  if (modo !== "mock") {
    const real = {
      fabricante: v.fabricante, validadeLote: v.validadeLote, estrategia: v.estrategia, grupoAtendimento: v.grupoAtendimento, localAplicacao: v.localAplicacao,
      viaAdministracao: v.viaAdministracao, condicaoMaternal: v.condicaoMaternal, "CBO do profissional": prof?.cbo ?? undefined, "RNDS_SOLICITANTE (ambiente)": process.env.RNDS_SOLICITANTE,
    };
    faltas.push(...Object.entries(real).filter(([, x]) => !x).map(([k]) => k));
    if (faltas.length) {
      await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: "PENDENTE", erro: `Dados faltantes para envio: ${faltas.join(", ")}` });
      return { dose, envio: "PENDENTE" as const };
    }
    try {
      const bundle = montarBundleRia({
        idSolicitante: process.env.RNDS_SOLICITANTE!, cnsPaciente: pac.cns!, cnsProfissional: prof!.cns!, cnesEstabelecimento: est.cnes, cboProfissional: prof!.cbo!,
        imunobiologico: v.imunobiologico, fabricante: v.fabricante!, lote: v.lote, validadeLote: v.validadeLote!, dataAplicacao: v.aplicadaEm, dose: v.dose,
        estrategia: v.estrategia!, grupoAtendimento: v.grupoAtendimento!, localAplicacao: v.localAplicacao!, viaAdministracao: v.viaAdministracao!, condicaoMaternal: v.condicaoMaternal!,
      });
      const r = await enviarRia(modo, bundle, prof!.cns!);
      await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: r.ok ? "ENVIADO" : "ERRO", protocolo: r.protocolo, payload: bundle, erro: r.erros.join("; ") || null });
      return { dose, envio: r.ok ? ("ENVIADO" as const) : ("ERRO" as const) };
    } catch (e) {
      await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: "ERRO", erro: e instanceof Error ? e.message : "falha desconhecida" });
      return { dose, envio: "ERRO" as const };
    }
  }
  if (faltas.length) {
    await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: "PENDENTE", erro: `Dados faltantes para envio: ${faltas.join(", ")}` });
    return { dose, envio: "PENDENTE" as const };
  }
  const entradaRnds = {
    idRegistro: dose.id,
    cnsPaciente: pac.cns!,
    cnesEstabelecimento: est.cnes,
    cnsProfissional: prof!.cns!,
    codigoImunobiologico: v.imunobiologico,
    dataAplicacao: v.aplicadaEm,
    lote: v.lote,
    dose: v.dose,
  };
  try {
    const bundle = montarBundleImunizacao(entradaRnds);
    const r = await rndsImunizacao.enviar!(entradaRnds);
    await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: r.ok ? "ENVIADO" : "ERRO", protocolo: r.protocolo, payload: bundle, erro: r.erros.join("; ") || null });
    return { dose, envio: r.ok ? ("ENVIADO" as const) : ("ERRO" as const) };
  } catch (e) {
    await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: "ERRO", erro: e instanceof Error ? e.message : "falha desconhecida" });
    return { dose, envio: "ERRO" as const };
  }
}
