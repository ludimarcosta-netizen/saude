import { and, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, dominioPessoal, estabelecimento, etnia, prontuarioNumero } from "@/db/schema";
import { hojeNoFuso } from "@/lib/domain/data-hora";
import { cnsValido } from "@/lib/domain/cns";
import { cpfValido, limparDigitos } from "@/lib/domain/cpf";
import { chaveFonetica } from "@/lib/domain/fonetica";
import { pisValido } from "@/lib/domain/pis";
import { exigir, type Perfil } from "./rbac";

export interface Ator {
  usuarioId: string;
  estabelecimentoId: string;
  perfil: Perfil;
}

const vazioParaUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const digitos = (v: unknown) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined);
/** Contato e endereço: todos opcionais; formato validado quando informado. */
function contatoShape() {
  return {
    telefone: z.preprocess(digitos, z.string().regex(/^\d{10,11}$/, "Telefone com DDD (10 ou 11 dígitos)").optional()),
    email: z.preprocess(vazioParaUndef, z.string().trim().toLowerCase().max(200).pipe(z.email("E-mail inválido")).optional()),
    cep: z.preprocess(digitos, z.string().regex(/^\d{8}$/, "CEP com 8 dígitos").optional()),
    logradouro: z.preprocess(vazioParaUndef, z.string().trim().max(200).optional()),
    numero: z.preprocess(vazioParaUndef, z.string().trim().max(20).optional()),
    complemento: z.preprocess(vazioParaUndef, z.string().trim().max(100).optional()),
    bairro: z.preprocess(vazioParaUndef, z.string().trim().max(100).optional()),
    municipioIbge: z.preprocess(digitos, z.string().regex(/^\d{7}$/, "Código IBGE do município com 7 dígitos").optional()),
    racaCor: z.preprocess(vazioParaUndef, z.coerce.number().int().min(1, "Raça/cor inválida").max(5, "Raça/cor inválida").optional()),
    etnia: z.preprocess(vazioParaUndef, z.string().trim().regex(/^[A-Za-z0-9]{4}$/, "Etnia: código de 4 caracteres").transform((v) => v.toUpperCase()).optional()),
    nacionalidade: z.preprocess(vazioParaUndef, z.coerce.number().int().min(1, "Nacionalidade inválida").max(3, "Nacionalidade inválida").optional()),
    nomePai: z.preprocess(vazioParaUndef, z.string().trim().max(200).optional()),
    municipioNascimentoIbge: z.preprocess(vazioParaUndef, z.string().regex(/^\d{7}$/, "Município de nascimento: código IBGE com 7 dígitos").optional()),
    situacaoRua: z.preprocess((v) => (v === "" || v === undefined || v === null ? undefined : v === "on" || v === "true" || v === true), z.boolean().optional()),
    uf: z.preprocess(vazioParaUndef, z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF com 2 letras").optional()),
  };
}
export const contatoSchema = z.object(contatoShape());

export const cidadaoSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo").max(200),
  nomeSocial: z.preprocess(vazioParaUndef, z.string().trim().max(200).optional()),
  nascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD"),
  sexo: z.enum(["F", "M", "I"]),
  cns: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined),
    z.string().refine(cnsValido, "CNS inválido").optional(),
  ),
  cpf: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined),
    z.string().refine(cpfValido, "CPF inválido").optional(),
  ),
  nomeMae: z.preprocess(vazioParaUndef, z.string().trim().max(200).optional()),
  ...contatoShape(),
});
export type EntradaCidadao = z.input<typeof cidadaoSchema>;

export async function criarCidadao(db: Db, ator: Ator, entrada: EntradaCidadao) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = cidadaoSchema.parse(entrada);
  if (new Date(d.nascimento).getTime() > Date.now()) throw new Error("Data de nascimento no futuro");
  await validarEtnia(db, d.racaCor, d.etnia);
  return db.transaction(async (tx) => {
    for (const [campo, valor] of [["cns", d.cns], ["cpf", d.cpf]] as const) {
      if (!valor) continue;
      const dup = await tx.select({ id: cidadao.id }).from(cidadao).where(and(eq(cidadao[campo], valor), isNull(cidadao.excluidoEm))).limit(1);
      if (dup.length) throw new Error(`Já existe cidadão com este ${campo.toUpperCase()}`);
    }
    const [novo] = await tx
      .insert(cidadao)
      .values({ ...d, chaveFonetica: chaveFonetica(d.nome) })
      .returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: novo.id, acao: "INCLUSAO", depois: novo });
    return novo;
  });
}

/** Dados do cartão de identificação do usuário (SIGSS: relatório "Usuários - Cartões"). Impressão de dado pessoal: leitura auditada. */
export async function cartaoParaImpressao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "cidadao:ler");
  z.uuid().parse(id);
  const [x] = await db.select({ nome: cidadao.nome, nomeSocial: cidadao.nomeSocial, nascimento: cidadao.nascimento, sexo: cidadao.sexo, nomeMae: cidadao.nomeMae, cns: cidadao.cns, cpf: cidadao.cpf, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(cidadao).innerJoin(estabelecimento, eq(estabelecimento.id, ator.estabelecimentoId)).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm), eq(cidadao.ativo, true)));
  if (!x) throw new Error("Paciente não encontrado ou inativo");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: id, acao: "LEITURA", depois: { impresso: "cartao" } });
  return x;
}

function filtroBuscaCidadao(db: Db, ator: Ator, termo: string) {
  const q = termo.trim();
  const base = isNull(cidadao.excluidoEm);
  if (!q) return base;
  const digitos = limparDigitos(q);
  const cond = digitos.length >= 6
    ? or(eq(cidadao.cns, digitos), eq(cidadao.cpf, digitos))
    : ilike(cidadao.chaveFonetica, `%${chaveFonetica(q).replace(/[%_\\]/g, "")}%`);
  // número do prontuário da unidade (ex.: "46397-0"): só dígitos e hífen, para não competir com a busca por nome
  const porProntuario = /^\d[\d-]*$/.test(q)
    ? inArray(cidadao.id, db.select({ id: prontuarioNumero.cidadaoId }).from(prontuarioNumero).where(and(eq(prontuarioNumero.estabelecimentoId, ator.estabelecimentoId), eq(prontuarioNumero.numero, q), isNull(prontuarioNumero.excluidoEm))))
    : undefined;
  return and(base, porProntuario ? or(cond, porProntuario) : cond);
}

export async function buscarCidadaos(db: Db, ator: Ator, termo: string) {
  exigir(ator.perfil, "cidadao:ler");
  return db.select().from(cidadao).where(filtroBuscaCidadao(db, ator, termo)).orderBy(cidadao.nome).limit(50);
}

export async function buscarCidadaosPaginado(db: Db, ator: Ator, termo: string, pag: { pagina?: number; porPagina?: number } = {}) {
  exigir(ator.perfil, "cidadao:ler");
  const pagina = Math.max(1, Math.trunc(pag.pagina ?? 1));
  const porPagina = Math.min(200, Math.max(1, Math.trunc(pag.porPagina ?? 50)));
  const where = filtroBuscaCidadao(db, ator, termo);
  const [itens, [{ total }]] = await Promise.all([
    db.select().from(cidadao).where(where).orderBy(cidadao.nome).limit(porPagina).offset((pagina - 1) * porPagina),
    db.select({ total: sql<number>`count(*)::int` }).from(cidadao).where(where),
  ]);
  return { itens, total, pagina, porPagina };
}

export async function excluirCidadao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "cidadao:excluir");
  z.uuid().parse(id);
  await db.transaction(async (tx) => {
    const [antes] = await tx.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Cidadão não encontrado");
    await tx.update(cidadao).set({ excluidoEm: new Date(), ativo: false }).where(eq(cidadao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "cidadao", entidadeId: id, acao: "EXCLUSAO", antes });
  });
}

/** Etnia só vale para raça/cor indígena e precisa existir no catálogo. */
async function validarEtnia(db: Pick<Db, "select">, racaCor: number | null | undefined, codigo: string | null | undefined) {
  if (!codigo) return;
  if (racaCor !== 5) throw new Error("A etnia só pode ser informada para raça/cor indígena");
  const [e] = await db.select({ codigo: etnia.codigo }).from(etnia).where(eq(etnia.codigo, codigo));
  if (!e) throw new Error("Etnia não encontrada no catálogo");
}

/** Atualiza só contato e endereço (campos informados em branco apagam o valor). */
export async function atualizarContato(db: Db, ator: Ator, id: string, entrada: z.input<typeof contatoSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  const d = contatoSchema.parse(entrada);
  await validarEtnia(db, d.racaCor, d.etnia);
  return db.transaction(async (tx) => {
    const [antes] = await tx.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Cidadão não encontrado");
    const valores = { telefone: d.telefone ?? null, email: d.email ?? null, cep: d.cep ?? null, logradouro: d.logradouro ?? null, numero: d.numero ?? null, complemento: d.complemento ?? null, bairro: d.bairro ?? null, municipioIbge: d.municipioIbge ?? null, uf: d.uf ?? null, racaCor: d.racaCor ?? null, etnia: d.racaCor === 5 ? (d.etnia ?? null) : null, nacionalidade: d.nacionalidade ?? null, nomePai: d.nomePai ?? null, municipioNascimentoIbge: d.municipioNascimentoIbge ?? null, situacaoRua: d.situacaoRua ?? null };
    const [depois] = await tx.update(cidadao).set({ ...valores, atualizadoEm: new Date() }).where(eq(cidadao.id, id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: id, acao: "ALTERACAO", antes: Object.fromEntries(Object.keys(valores).map((k) => [k, (antes as Record<string, unknown>)[k]])), depois: valores });
    return depois;
  });
}

export const prontuarioSchema = z.object({ cidadaoId: z.uuid(), numero: z.string().trim().min(1, "Informe o número").max(15, "Número do prontuário: até 15 caracteres").regex(/^\d[\d-]*$/, "Use só dígitos e hífen") });

/**
 * Define o número do prontuário do paciente na unidade do usuário (SIGSS: "número do prontuário" por local). Troca o número se já houver um; recusa número já usado por outro paciente
 * na mesma unidade. Fica na auditoria com o número anterior.
 */
export async function definirNumeroProntuario(db: Db, ator: Ator, entrada: z.input<typeof prontuarioSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = prontuarioSchema.parse(entrada);
  return db.transaction(async (tx) => {
    const [c] = await tx.select({ id: cidadao.id }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
    if (!c) throw new Error("Paciente não encontrado");
    const [outro] = await tx.select({ id: prontuarioNumero.cidadaoId }).from(prontuarioNumero).where(and(eq(prontuarioNumero.estabelecimentoId, ator.estabelecimentoId), eq(prontuarioNumero.numero, d.numero), isNull(prontuarioNumero.excluidoEm)));
    if (outro && outro.id !== d.cidadaoId) throw new Error("Este número de prontuário já pertence a outro paciente nesta unidade");
    const [atual] = await tx.select().from(prontuarioNumero).where(and(eq(prontuarioNumero.cidadaoId, d.cidadaoId), eq(prontuarioNumero.estabelecimentoId, ator.estabelecimentoId), isNull(prontuarioNumero.excluidoEm)));
    if (atual?.numero === d.numero) return atual;
    const r = atual
      ? (await tx.update(prontuarioNumero).set({ numero: d.numero, atualizadoEm: new Date() }).where(eq(prontuarioNumero.id, atual.id)).returning())[0]
      : (await tx.insert(prontuarioNumero).values({ cidadaoId: d.cidadaoId, estabelecimentoId: ator.estabelecimentoId, numero: d.numero }).returning())[0];
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "prontuario_numero", entidadeId: r.id, acao: atual ? "ALTERACAO" : "INCLUSAO", antes: atual ? { numero: atual.numero } : undefined, depois: { cidadaoId: d.cidadaoId, numero: d.numero } });
    return r;
  });
}

/** Números de prontuário do paciente (um por unidade), com o nome da unidade. */
export async function numerosDeProntuario(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "cidadao:ler");
  return db.select({ numero: prontuarioNumero.numero, unidade: estabelecimento.nome, estabelecimentoId: prontuarioNumero.estabelecimentoId })
    .from(prontuarioNumero).innerJoin(estabelecimento, eq(estabelecimento.id, prontuarioNumero.estabelecimentoId))
    .where(and(eq(prontuarioNumero.cidadaoId, cidadaoId), isNull(prontuarioNumero.excluidoEm))).orderBy(estabelecimento.nome);
}

export { TIPOS_BLOQUEIO, type TipoBloqueio } from "@/lib/domain/tipos-bloqueio";
import { TIPOS_BLOQUEIO, type TipoBloqueio } from "@/lib/domain/tipos-bloqueio";

/** Bloqueia o cadastro com o tipo e a observação (SIGSS: bloqueio de paciente). É um alerta exibido ao agendar e na ficha; não impede o agendamento (o SIGSS também não impede). */
export async function bloquearCidadao(db: Db, ator: Ator, id: string, entrada: { tipo: string; observacao: string }) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  const d = z.object({ tipo: z.enum(Object.keys(TIPOS_BLOQUEIO) as [TipoBloqueio, ...TipoBloqueio[]]), observacao: z.string().trim().min(3, "Informe a observação do bloqueio").max(300) }).parse(entrada);
  await db.transaction(async (tx) => {
    const [antes] = await tx.select({ t: cidadao.bloqueioTipo, o: cidadao.bloqueioObs }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Paciente não encontrado");
    await tx.update(cidadao).set({ bloqueioTipo: d.tipo, bloqueioObs: d.observacao, atualizadoEm: new Date() }).where(eq(cidadao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "cidadao", entidadeId: id, acao: "ALTERACAO", antes: { bloqueioTipo: antes.t, bloqueioObs: antes.o }, depois: { bloqueioTipo: d.tipo, bloqueioObs: d.observacao } });
  });
}

/** Remove o bloqueio do cadastro. */
export async function liberarCidadao(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  await db.transaction(async (tx) => {
    const [antes] = await tx.select({ t: cidadao.bloqueioTipo, o: cidadao.bloqueioObs }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Paciente não encontrado");
    if (!antes.t) throw new Error("O cadastro não está bloqueado");
    await tx.update(cidadao).set({ bloqueioTipo: null, bloqueioObs: null, atualizadoEm: new Date() }).where(eq(cidadao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "cidadao", entidadeId: id, acao: "ALTERACAO", antes: { bloqueioTipo: antes.t, bloqueioObs: antes.o }, depois: { bloqueioTipo: null } });
  });
}

const alerg = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(300).nullable().optional());
/** Registra as alergias (medicamentos, alimentos, outras); texto em branco limpa o campo. Aparecem como alerta na ficha e ao agendar. */
export async function registrarAlergias(db: Db, ator: Ator, id: string, entrada: { medicamentos?: string | null; alimentos?: string | null; outros?: string | null }) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(id);
  const d = z.object({ medicamentos: alerg, alimentos: alerg, outros: alerg }).parse(entrada);
  await db.transaction(async (tx) => {
    const [antes] = await tx.select({ m: cidadao.alergiaMedicamentos, a: cidadao.alergiaAlimentos, o: cidadao.alergiaOutros }).from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Paciente não encontrado");
    const novo = { alergiaMedicamentos: d.medicamentos ?? null, alergiaAlimentos: d.alimentos ?? null, alergiaOutros: d.outros ?? null };
    await tx.update(cidadao).set({ ...novo, atualizadoEm: new Date() }).where(eq(cidadao.id, id));
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, perfil: ator.perfil, entidade: "cidadao", entidadeId: id, acao: "ALTERACAO", antes: { alergiaMedicamentos: antes.m, alergiaAlimentos: antes.a, alergiaOutros: antes.o }, depois: novo });
  });
}

const op = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
export const dadosPessoaisSchema = z.object({
  rg: z.preprocess(op, z.string().trim().max(20, "RG: até 20 caracteres").optional()),
  rgOrgaoEmissor: z.preprocess(op, z.string().trim().max(10).optional()),
  rgUf: z.preprocess(op, z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF do RG com 2 letras").optional()),
  rgEmissaoEm: z.preprocess(op, z.iso.date("Data de emissão do RG inválida").optional()),
  pis: z.preprocess((v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined), z.string().refine(pisValido, "PIS/PASEP inválido (11 dígitos com dígito verificador)").optional()),
  dnv: z.preprocess((v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined), z.string().regex(/^\d{11}$/, "Declaração de nascido vivo: 11 dígitos").optional()),
  estadoCivil: z.preprocess(op, z.string().trim().max(10).optional()),
  situacaoFamiliar: z.preprocess(op, z.string().trim().max(10).optional()),
  grauInstrucao: z.preprocess(op, z.string().trim().max(10).optional()),
  religiao: z.preprocess(op, z.string().trim().max(10).optional()),
  ocupacaoCbo: z.preprocess((v) => (typeof v === "string" && v.trim() ? limparDigitos(v) : undefined), z.string().regex(/^\d{6}$/, "Ocupação: CBO com 6 dígitos").optional()),
});

/** Domínios do cadastro pessoal (estado civil, grau de instrução, órgão emissor do RG, religião) para os formulários. */
export async function dominiosPessoais(db: Db, ator: Ator) {
  exigir(ator.perfil, "cidadao:ler");
  const r = await db.select().from(dominioPessoal).orderBy(dominioPessoal.tipo, dominioPessoal.nome);
  const por = (t: string) => r.filter((x) => x.tipo === t).map((x) => ({ codigo: x.codigo, nome: x.nome }));
  return { estadoCivil: por("ESTADO_CIVIL"), grauInstrucao: por("GRAU_INSTRUCAO"), orgaoEmissor: por("ORGAO_EMISSOR"), religiao: por("RELIGIAO"), situacaoFamiliar: por("SITUACAO_FAMILIAR") };
}

/**
 * Atualiza documentos e dados sociais do paciente (RG, PIS, nascido vivo, estado civil, grau de instrução, religião, ocupação; SIGSS def_entidades_fisicas). Campo em branco limpa;
 * os códigos de domínio precisam existir no catálogo quando ele está carregado; a data do RG não pode ser futura nem anterior ao nascimento. Fica na auditoria com o valor anterior.
 */
export async function atualizarDadosPessoais(db: Db, ator: Ator, id: string, entrada: z.input<typeof dadosPessoaisSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  z.uuid().parse(id);
  const d = dadosPessoaisSchema.parse(entrada);
  const hoje = hojeNoFuso();
  const doms = await dominiosPessoais(db, ator);
  const conferir = (rot: string, lista: { codigo: string }[], v: string | undefined) => { if (v && lista.length && !lista.some((x) => x.codigo === v)) throw new Error(`${rot} não consta no catálogo`); };
  conferir("Estado civil", doms.estadoCivil, d.estadoCivil); conferir("Grau de instrução", doms.grauInstrucao, d.grauInstrucao); conferir("Órgão emissor", doms.orgaoEmissor, d.rgOrgaoEmissor); conferir("Religião", doms.religiao, d.religiao); conferir("Situação familiar", doms.situacaoFamiliar, d.situacaoFamiliar);
  if (d.rgEmissaoEm && d.rgEmissaoEm > hoje) throw new Error("Data de emissão do RG no futuro");
  return db.transaction(async (tx) => {
    const [antes] = await tx.select().from(cidadao).where(and(eq(cidadao.id, id), isNull(cidadao.excluidoEm)));
    if (!antes) throw new Error("Paciente não encontrado");
    if (d.rgEmissaoEm && d.rgEmissaoEm < antes.nascimento) throw new Error("Data de emissão do RG anterior ao nascimento");
    const v = { rg: d.rg ?? null, rgOrgaoEmissor: d.rgOrgaoEmissor ?? null, rgUf: d.rgUf ?? null, rgEmissaoEm: d.rgEmissaoEm ?? null, pis: d.pis ?? null, dnv: d.dnv ?? null, estadoCivil: d.estadoCivil ?? null, situacaoFamiliar: d.situacaoFamiliar ?? null,
      grauInstrucao: d.grauInstrucao ?? null, religiao: d.religiao ?? null, ocupacaoCbo: d.ocupacaoCbo ?? null };
    const [depois] = await tx.update(cidadao).set({ ...v, atualizadoEm: new Date() }).where(eq(cidadao.id, id)).returning();
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: id, acao: "ALTERACAO", antes: Object.fromEntries(Object.keys(v).map((k) => [k, (antes as Record<string, unknown>)[k]])), depois: v });
    return depois;
  });
}
