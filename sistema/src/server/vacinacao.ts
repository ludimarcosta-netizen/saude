import { and, asc, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, envioIntegracao, estabelecimento, pniDose, pniEstrategia, pniFaixaEtaria, pniGrupoAtendimento, pniImunobiologico, pniIncompatibilidade, pniLocalAplicacao, pniLote, pniProdutor, pniRegra, pniViaAdministracao, usuario, vacinacao } from "@/db/schema";
import { cnsValido } from "@/lib/domain/cns";
import { enviarRia, montarBundleRia } from "@/lib/integracoes/rnds/ria";
import { modoAtual } from "@/lib/integracoes/tipos";
import type { Ator } from "./cidadao";
import { avaliarRegras } from "@/lib/domain/regras-vacinais";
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
  turno: z.preprocess((x) => (x === "" || x === null ? undefined : x), z.coerce.number().int().min(1, "Turno: 1 manhã, 2 tarde, 3 noite").max(3, "Turno: 1 manhã, 2 tarde, 3 noite").optional()),
  doseRepetida: z.preprocess((x) => x === "on" || x === "true" || x === true, z.boolean()).default(false),
  cid10Indicacao: z.preprocess((x) => (typeof x === "string" && x.trim() === "" ? undefined : x), z.string().trim().toUpperCase().regex(/^[A-Z]\d{2}(\.?\d{1,2})?$/, "CID-10 de indicação inválido").optional()),
  proximaDose: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data da próxima dose inválida").optional().or(z.literal("").transform(() => undefined)),
}).refine((v) => !v.proximaDose || v.proximaDose > v.aplicadaEm, { message: "A próxima dose deve ser depois da data de aplicação", path: ["proximaDose"] });

export type CodigosVacina = Partial<Record<"imunobiologico" | "dose" | "estrategia" | "grupoAtendimento" | "localAplicacao" | "viaAdministracao" | "fabricante", Set<string>>>;
const ROTULO_CODIGO: Record<keyof CodigosVacina, string> = { imunobiologico: "Imunobiológico", dose: "Dose", estrategia: "Estratégia", grupoAtendimento: "Grupo de atendimento", localAplicacao: "Local de aplicação", viaAdministracao: "Via de administração", fabricante: "Fabricante" };

/** Confere cada código informado contra o catálogo correspondente; catálogo ausente ou vazio não valida (base sem catálogo carregado). */
export function conferirCodigos(v: Partial<Record<keyof CodigosVacina, string | undefined>>, catalogos: CodigosVacina) {
  for (const k of Object.keys(ROTULO_CODIGO) as (keyof CodigosVacina)[]) {
    const cat = catalogos[k], valor = v[k]?.trim();
    if (valor && cat && cat.size > 0 && !cat.has(valor)) throw new Error(`${ROTULO_CODIGO[k]} "${valor}" não consta no catálogo da vacinação`);
  }
}

let cacheCatalogos: { v: CodigosVacina; exp: number } | null = null;

async function codigosDosCatalogos(db: Db): Promise<CodigosVacina> {
  if (process.env.NODE_ENV !== "test" && cacheCatalogos && cacheCatalogos.exp > Date.now()) {
    return cacheCatalogos.v;
  }
  const [imuno, dose, estrategia, grupo, local, via, produtor] = await Promise.all([
    db.select({ c: pniImunobiologico.codigo }).from(pniImunobiologico), db.select({ c: pniDose.codigo }).from(pniDose), db.select({ c: pniEstrategia.codigo }).from(pniEstrategia),
    db.select({ c: pniGrupoAtendimento.codigo }).from(pniGrupoAtendimento), db.select({ c: pniLocalAplicacao.codigo }).from(pniLocalAplicacao),
    db.select({ c: pniViaAdministracao.codigo }).from(pniViaAdministracao), db.select({ c: pniProdutor.codigo }).from(pniProdutor)]);
  const s = (r: { c: string }[]) => new Set(r.map((x) => x.c));
  const res = { imunobiologico: s(imuno), dose: s(dose), estrategia: s(estrategia), grupoAtendimento: s(grupo), localAplicacao: s(local), viaAdministracao: s(via), fabricante: s(produtor) };
  if (process.env.NODE_ENV !== "test") {
    cacheCatalogos = { v: res, exp: Date.now() + 60_000 };
  }
  return res;
}

/** Catálogos para o formulário de vacina: o vacinador escolhe em vez de digitar códigos. Lotes: só os ativos e dentro da validade. */
export async function catalogosVacina(db: Db, ator: Ator, hoje: string) {
  exigir(ator.perfil, "vacina:registrar");
  const [imunobiologicos, doses, estrategias, grupos, locais, vias, fabricantes, lotes] = await Promise.all([
    db.select().from(pniImunobiologico).orderBy(asc(pniImunobiologico.nome)), db.select().from(pniDose).orderBy(asc(pniDose.descricao)), db.select().from(pniEstrategia).orderBy(asc(pniEstrategia.nome)),
    db.select().from(pniGrupoAtendimento).orderBy(asc(pniGrupoAtendimento.nome)), db.select().from(pniLocalAplicacao).orderBy(asc(pniLocalAplicacao.nome)),
    db.select().from(pniViaAdministracao).orderBy(asc(pniViaAdministracao.nome)), db.select().from(pniProdutor).orderBy(asc(pniProdutor.nome)),
    db.select({ imunobiologico: pniLote.imunobiologico, lote: pniLote.lote, validade: pniLote.validade, fabricante: pniLote.produtorCodigo }).from(pniLote)
      .where(and(eq(pniLote.ativo, true), or(isNull(pniLote.validade), gte(pniLote.validade, hoje)))).orderBy(asc(pniLote.lote))]);
  return { imunobiologicos, doses, estrategias, grupos, locais, vias, fabricantes, lotes };
}

/**
 * Registra a dose e tenta enviá-la à RNDS. O registro clínico nunca se perde se o envio falhar:
 * o envio fica em `envio_integracao` com status ERRO/PENDENTE para reenvio.
 */
export async function registrarVacina(db: Db, ator: Ator, entrada: z.input<typeof vacinaSchema>) {
  exigir(ator.perfil, "vacina:registrar");
  const v = vacinaSchema.parse(entrada);
  const [pac] = await db.select().from(cidadao).where(and(eq(cidadao.id, v.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!pac || !pac.ativo) throw new Error("Cidadão inativo ou inexistente: registro bloqueado");
  const av = await avaliarDose(db, v, pac.nascimento);
  const automatico = !v.proximaDose && av.aprazamento ? av.aprazamento : null;
  const r = await registrarVacinaSemRegras(db, ator, automatico ? { ...entrada, proximaDose: automatico.data } : entrada, pac);
  return { ...r, avisos: av.avisos, aprazamentoAutomatico: automatico };
}

/** Avalia as regras vacinais (SIGSS tb_pni_regra_vacinal) para a dose: avisos que não bloqueiam e o aprazamento sugerido. Sem regras carregadas, nada a avisar. */
async function avaliarDose(db: Db, v: z.output<typeof vacinaSchema>, nascimento: string) {
  const [regras, anteriores, incomp] = await Promise.all([
    db.select({ dose: pniRegra.dose, diasAprazamento: pniRegra.diasAprazamento, doseAprazamento: pniRegra.doseAprazamento, minDiasDoseAnterior: pniRegra.minDiasDoseAnterior, faixa: pniFaixaEtaria })
      .from(pniRegra).leftJoin(pniFaixaEtaria, eq(pniFaixaEtaria.id, pniRegra.faixaId)).where(eq(pniRegra.imunobiologico, v.imunobiologico)),
    db.select({ aplicadaEm: vacinacao.aplicadaEm }).from(vacinacao).where(and(eq(vacinacao.cidadaoId, v.cidadaoId), eq(vacinacao.imunobiologico, v.imunobiologico), isNull(vacinacao.excluidoEm))),
    db.select({ outro: pniIncompatibilidade.incompativel, minDias: pniIncompatibilidade.minDias, nome: pniImunobiologico.nome }).from(pniIncompatibilidade)
      .innerJoin(pniImunobiologico, eq(pniImunobiologico.codigo, pniIncompatibilidade.incompativel)).where(eq(pniIncompatibilidade.imunobiologico, v.imunobiologico)),
  ]);
  const aplicadas = incomp.length
    ? await db.select({ imunobiologico: vacinacao.imunobiologico, aplicadaEm: vacinacao.aplicadaEm }).from(vacinacao).where(and(eq(vacinacao.cidadaoId, v.cidadaoId), inArray(vacinacao.imunobiologico, incomp.map((i) => i.outro)), isNull(vacinacao.excluidoEm)))
    : [];
  return avaliarRegras({
    dose: v.dose, aplicadaEm: v.aplicadaEm, nascimento,
    regras: regras.map((r) => ({ dose: r.dose, diasAprazamento: r.diasAprazamento, doseAprazamento: r.doseAprazamento, minDiasDoseAnterior: r.minDiasDoseAnterior, faixa: r.faixa })),
    anterioresMesmoImuno: anteriores.map((a) => a.aplicadaEm),
    incompativeis: aplicadas.flatMap((a) => { const i = incomp.find((x) => x.outro === a.imunobiologico); return i ? [{ nome: i.nome, aplicadaEm: a.aplicadaEm, minDias: i.minDias }] : []; }),
  });
}

async function registrarVacinaSemRegras(db: Db, ator: Ator, entrada: z.input<typeof vacinaSchema>, pacExistente?: typeof cidadao.$inferSelect) {
  exigir(ator.perfil, "vacina:registrar");
  const v = vacinaSchema.parse(entrada);

  const pac = pacExistente ?? (await db.select().from(cidadao).where(and(eq(cidadao.id, v.cidadaoId), isNull(cidadao.excluidoEm))))[0];
  if (!pac || !pac.ativo) throw new Error("Cidadão inativo ou inexistente: registro bloqueado");
  conferirCodigos(v, await codigosDosCatalogos(db));
  const [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const [prof] = await db.select().from(usuario).where(eq(usuario.id, ator.usuarioId));

  const dose = await db.transaction(async (tx) => {
    const [d] = await tx
      .insert(vacinacao)
      .values({ cidadaoId: pac.id, estabelecimentoId: est.id, imunobiologico: v.imunobiologico, dose: v.dose, lote: v.lote, aplicadaEm: v.aplicadaEm,
        fabricante: v.fabricante || null, validadeLote: v.validadeLote ?? null, estrategia: v.estrategia || null, grupoAtendimento: v.grupoAtendimento || null,
        localAplicacao: v.localAplicacao || null, viaAdministracao: v.viaAdministracao || null, condicaoMaternal: v.condicaoMaternal || null, turno: v.turno ?? null, doseRepetida: v.doseRepetida, cid10Indicacao: v.cid10Indicacao ? v.cid10Indicacao.replace(".", "") : null, proximaDose: v.proximaDose ?? null })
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
  if (!cnsValido(pac.cns!) || !cnsValido(prof!.cns!)) {
    const err = "CNS do paciente ou do profissional inválido para envio RNDS";
    await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: "ERRO", erro: err });
    return { dose, envio: "ERRO" as const };
  }
  const protocolo = `MOCK-${dose.id.slice(0, 8)}`;
  const payloadMock = {
    simulacao: true,
    doseId: dose.id,
    cnesEstabelecimento: est.cnes,
    imunobiologico: v.imunobiologico,
    dose: v.dose,
    lote: v.lote,
    dataAplicacao: v.aplicadaEm,
  };
  await db.insert(envioIntegracao).values({ sistema: "RNDS", modo, referencia: dose.id, status: "ENVIADO", protocolo, payload: payloadMock, erro: null });
  return { dose, envio: "ENVIADO" as const };
}
