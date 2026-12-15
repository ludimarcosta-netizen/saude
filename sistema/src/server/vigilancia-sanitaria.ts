import { readFile } from "node:fs/promises";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, usuario, visaEstabelecimento, visaVisita, visaVisitaFoto, visaVisitaItem } from "@/db/schema";
import { cnpjValido } from "@/lib/domain/cnpj";
import { cpfValido, limparDigitos } from "@/lib/domain/cpf";
import { caminhoAbsoluto, gravarArquivo, validarArquivo } from "./anexo";
import type { Ator } from "./cidadao";
import { competenciaDe, dataBrasilia, registrarProducao } from "./producao";
import { exigir } from "./rbac";
import { procedimento as buscarProcedimento } from "./sigtap";

const vazio = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const txt = (max: number) => z.preprocess(vazio, z.string().trim().max(max).optional());
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

export const estabelecimentoVisaSchema = z.object({
  tipoPessoa: z.enum(["F", "J"], { message: "Informe pessoa física ou jurídica" }),
  nome: z.string().trim().min(3, "Informe o nome ou a razão social").max(200),
  documento: z.preprocess(vazio, z.string().trim().optional()),
  nomeFantasia: txt(200), proprietario: txt(200), contador: txt(200), inscricaoMunicipal: txt(30), alvara: txt(30),
  areaM2: z.preprocess((v) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.trim().replace(/\./g, "").replace(",", ".")) : v), z.coerce.number("Área inválida").min(0).max(10_000_000).optional()),
  inicioAtividade: z.preprocess(vazio, dataIso.optional()),
  cnaes: z.array(z.string().regex(/^\d{7}$/, "CNAE tem 7 dígitos")).max(30).default([]),
  contato: txt(100), email: z.preprocess(vazio, z.string().trim().email("E-mail inválido").max(120).optional()),
  telefone1: txt(20), telefone2: txt(20), cep: z.preprocess(vazio, z.string().regex(/^\d{8}$/, "CEP tem 8 dígitos").optional()),
  logradouro: txt(200), numero: txt(20), complemento: txt(100), bairro: txt(100), observacao: txt(500),
}).superRefine((v, ctx) => {
  if (!v.documento) return;
  const d = limparDigitos(v.documento);
  if (v.tipoPessoa === "J" ? !cnpjValido(d) : !cpfValido(d)) ctx.addIssue({ code: "custom", path: ["documento"], message: v.tipoPessoa === "J" ? "CNPJ inválido" : "CPF inválido" });
});

/** Cadastra o estabelecimento (ou pessoa) fiscalizado. Documento é único entre os ativos. */
export async function cadastrarEstabelecimentoVisa(db: Db, ator: Ator, entrada: z.input<typeof estabelecimentoVisaSchema>) {
  exigir(ator.perfil, "vigilancia:notificar");
  const d = estabelecimentoVisaSchema.parse(entrada);
  const documento = d.documento ? limparDigitos(d.documento) : null;
  if (documento) {
    const [ja] = await db.select({ id: visaEstabelecimento.id }).from(visaEstabelecimento).where(and(eq(visaEstabelecimento.documento, documento), isNull(visaEstabelecimento.excluidoEm)));
    if (ja) throw new Error("Já existe um estabelecimento com este documento");
  }
  const [x] = await db.insert(visaEstabelecimento).values({ ...d, documento, areaM2: d.areaM2 === undefined ? null : d.areaM2.toFixed(2), inicioAtividade: d.inicioAtividade ?? null }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_estabelecimento", entidadeId: x.id, acao: "INCLUSAO", depois: { id: x.id, tipoPessoa: x.tipoPessoa } });
  return x;
}

/** Busca por nome, nome fantasia ou documento (até 100). */
export async function buscarEstabelecimentosVisa(db: Db, ator: Ator, q = "") {
  exigir(ator.perfil, "vigilancia:ler");
  const t = q.trim().slice(0, 100);
  const dig = /^[\d.\-/\s]+$/.test(t) ? limparDigitos(t) : ""; // só busca por documento quando o termo é número/pontuação
  const cond = [isNull(visaEstabelecimento.excluidoEm), eq(visaEstabelecimento.ativo, true)];
  if (t) cond.push(or(ilike(visaEstabelecimento.nome, `%${t.replace(/[%_]/g, "")}%`), ilike(visaEstabelecimento.nomeFantasia, `%${t.replace(/[%_]/g, "")}%`), dig.length >= 6 ? ilike(visaEstabelecimento.documento, `${dig}%`) : sql`false`)!);
  return db.select().from(visaEstabelecimento).where(and(...cond)).orderBy(asc(visaEstabelecimento.nome)).limit(100);
}

export const visitaSchema = z.object({
  estabelecimentoVisaId: z.uuid("Escolha o estabelecimento"),
  data: dataIso,
  hora: z.preprocess(vazio, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida").optional()),
  situacao: z.enum(["AGENDADA", "REALIZADA"]).default("REALIZADA"),
  processo: txt(40), observacao: txt(500),
  agentes: z.array(z.uuid()).max(20).default([]),
  itens: z.array(z.object({ procedimento: z.string().regex(/^\d{10}$/, "Procedimento SIGTAP deve ter 10 dígitos"), executorId: z.uuid().optional(), observacao: txt(200) })).max(30).default([]),
});

async function validarEquipe(tx: Db, ids: string[]) {
  if (!ids.length) return;
  const achados = await tx.select({ id: usuario.id }).from(usuario).where(and(inArray(usuario.id, ids), eq(usuario.ativo, true), isNull(usuario.excluidoEm)));
  if (achados.length !== new Set(ids).size) throw new Error("Agente inexistente ou inativo");
}

/** Itens de uma visita realizada: cada procedimento é produção do agente que o executou (BPA, origem VISA). */
async function gerarItens(tx: Db, ator: Ator, visita: typeof visaVisita.$inferSelect, itens: z.output<typeof visitaSchema>["itens"]) {
  const padrao = visita.agentes[0] ?? ator.usuarioId;
  const linhas = [];
  for (const it of itens) {
    if (!(await buscarProcedimento(tx, it.procedimento))) throw new Error(`Procedimento ${it.procedimento} não existe na tabela SIGTAP carregada`);
    const executorId = it.executorId ?? padrao;
    await validarEquipe(tx, [executorId]);
    const [x] = await tx.insert(visaVisitaItem).values({ visitaId: visita.id, procedimento: it.procedimento, executorId, observacao: it.observacao ?? null }).returning();
    const [prof] = await tx.select({ cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, executorId));
    linhas.push({ chave: `VISA:${x.id}`, estabelecimentoId: visita.unidadeId, cidadaoId: null, profissionalId: executorId, cnsProfissional: prof?.cns ?? null, cbo: prof?.cbo ?? null,
      data: visita.data, procedimento: it.procedimento, origem: "VISA", competenciaApresentacao: competenciaDe(new Date()) });
  }
  await registrarProducao(tx, linhas);
}

/** Registra a visita: realizada (com ao menos um procedimento, não futura) ou agendada (sem procedimentos). */
export async function registrarVisita(db: Db, ator: Ator, entrada: z.input<typeof visitaSchema>) {
  exigir(ator.perfil, "vigilancia:notificar");
  const d = visitaSchema.parse(entrada);
  const hoje = dataBrasilia(new Date());
  if (d.situacao === "REALIZADA") {
    if (d.data > hoje) throw new Error("Visita realizada não pode ter data futura");
    if (d.itens.length === 0) throw new Error("Visita realizada exige ao menos um procedimento");
  } else if (d.itens.length) throw new Error("Visita agendada não leva procedimentos: informe-os ao concluir");
  return db.transaction(async (tx) => {
    const [e] = await tx.select({ id: visaEstabelecimento.id }).from(visaEstabelecimento).where(and(eq(visaEstabelecimento.id, d.estabelecimentoVisaId), eq(visaEstabelecimento.ativo, true), isNull(visaEstabelecimento.excluidoEm)));
    if (!e) throw new Error("Estabelecimento inexistente ou inativo");
    await validarEquipe(tx as unknown as Db, d.agentes);
    const [v] = await tx.insert(visaVisita).values({ estabelecimentoVisaId: d.estabelecimentoVisaId, unidadeId: ator.estabelecimentoId, data: d.data, hora: d.hora ?? null, situacao: d.situacao, processo: d.processo ?? null, observacao: d.observacao ?? null, agentes: [...new Set(d.agentes)] }).returning();
    if (d.situacao === "REALIZADA") await gerarItens(tx as unknown as Db, ator, v, d.itens);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_visita", entidadeId: v.id, acao: "INCLUSAO", depois: { situacao: v.situacao, data: v.data, itens: d.itens.length } });
    return v;
  });
}

/** Conclui uma visita agendada: informa os procedimentos realizados e gera a produção. */
export async function concluirVisita(db: Db, ator: Ator, id: string, entrada: { itens: z.input<typeof visitaSchema>["itens"]; observacao?: string }) {
  exigir(ator.perfil, "vigilancia:notificar");
  z.uuid().parse(id);
  const d = visitaSchema.pick({ itens: true }).parse({ itens: entrada.itens });
  if (d.itens.length === 0) throw new Error("Informe ao menos um procedimento");
  return db.transaction(async (tx) => {
    const [v] = await tx.update(visaVisita).set({ situacao: "REALIZADA", observacao: entrada.observacao?.trim() || sql`${visaVisita.observacao}`, atualizadoEm: new Date() })
      .where(and(eq(visaVisita.id, id), eq(visaVisita.unidadeId, ator.estabelecimentoId), eq(visaVisita.situacao, "AGENDADA"), isNull(visaVisita.excluidoEm))).returning();
    if (!v) throw new Error("Visita não encontrada ou já concluída");
    if (v.data > dataBrasilia(new Date())) throw new Error("A visita ainda não aconteceu (data futura)");
    await gerarItens(tx as unknown as Db, ator, v, d.itens);
    await tx.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_visita", entidadeId: id, acao: "ALTERACAO", antes: { situacao: "AGENDADA" }, depois: { situacao: "REALIZADA", itens: d.itens.length } });
    return v;
  });
}

export async function cancelarVisita(db: Db, ator: Ator, id: string) {
  exigir(ator.perfil, "vigilancia:notificar");
  z.uuid().parse(id);
  const r = await db.update(visaVisita).set({ situacao: "CANCELADA", atualizadoEm: new Date() })
    .where(and(eq(visaVisita.id, id), eq(visaVisita.unidadeId, ator.estabelecimentoId), eq(visaVisita.situacao, "AGENDADA"), isNull(visaVisita.excluidoEm))).returning({ id: visaVisita.id });
  if (!r.length) throw new Error("Só visita agendada pode ser cancelada");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_visita", entidadeId: id, acao: "ALTERACAO", antes: { situacao: "AGENDADA" }, depois: { situacao: "CANCELADA" } });
}

/** Visitas da unidade no período, com estabelecimento, agentes e procedimentos. */
export async function listarVisitas(db: Db, ator: Ator, f: { de: string; ate: string; situacao?: string }) {
  exigir(ator.perfil, "vigilancia:ler");
  const p = z.object({ de: dataIso, ate: dataIso, situacao: z.enum(["AGENDADA", "REALIZADA", "CANCELADA"]).optional() }).parse({ ...f, situacao: f.situacao || undefined });
  const vs = await db.select({ v: visaVisita, nome: visaEstabelecimento.nome, fantasia: visaEstabelecimento.nomeFantasia }).from(visaVisita)
    .innerJoin(visaEstabelecimento, eq(visaEstabelecimento.id, visaVisita.estabelecimentoVisaId))
    .where(and(eq(visaVisita.unidadeId, ator.estabelecimentoId), isNull(visaVisita.excluidoEm), gte(visaVisita.data, p.de), lte(visaVisita.data, p.ate), p.situacao ? eq(visaVisita.situacao, p.situacao) : undefined))
    .orderBy(desc(visaVisita.data), desc(visaVisita.criadoEm)).limit(500);
  const itens = vs.length ? await db.select().from(visaVisitaItem).where(inArray(visaVisitaItem.visitaId, vs.map((x) => x.v.id))) : [];
  const fotos = vs.length
    ? await db.select({ id: visaVisitaFoto.id, visitaId: visaVisitaFoto.visitaId, nome: visaVisitaFoto.nome, descricao: visaVisitaFoto.descricao, extensao: visaVisitaFoto.extensao, tamanho: visaVisitaFoto.tamanho, criadoEm: visaVisitaFoto.criadoEm })
        .from(visaVisitaFoto)
        .where(and(inArray(visaVisitaFoto.visitaId, vs.map((x) => x.v.id)), isNull(visaVisitaFoto.excluidoEm)))
        .orderBy(asc(visaVisitaFoto.criadoEm))
    : [];
  const agentes = new Map((await db.select({ id: usuario.id, nome: usuario.nome }).from(usuario).where(inArray(usuario.id, [...new Set(vs.flatMap((x) => x.v.agentes))].length ? [...new Set(vs.flatMap((x) => x.v.agentes))] : ["00000000-0000-0000-0000-000000000000"]))).map((u) => [u.id, u.nome]));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_visita", entidadeId: ator.estabelecimentoId, acao: "LEITURA" });
  return vs.map((x) => ({
    ...x,
    itens: itens.filter((i) => i.visitaId === x.v.id),
    fotos: fotos.filter((f) => f.visitaId === x.v.id),
    nomesAgentes: x.v.agentes.map((a) => agentes.get(a) ?? "—"),
  }));
}

export async function anexarFotoVisita(db: Db, ator: Ator, entrada: { visitaId: string; nome: string; descricao?: string; bytes: Uint8Array }) {
  exigir(ator.perfil, "vigilancia:notificar");
  z.uuid().parse(entrada.visitaId);
  const nome = z.string().trim().min(1, "Informe o nome do arquivo").max(200).parse(entrada.nome);
  const descricao = txt(300).parse(entrada.descricao);
  const ext = nome.includes(".") ? (nome.split(".").pop() ?? "") : "";
  const { extensao } = validarArquivo(nome, ext, entrada.bytes);
  if (!["jpg", "png"].includes(extensao)) throw new Error("Envie uma foto JPG ou PNG");
  const [visita] = await db.select({ id: visaVisita.id }).from(visaVisita)
    .where(and(eq(visaVisita.id, entrada.visitaId), eq(visaVisita.unidadeId, ator.estabelecimentoId), isNull(visaVisita.excluidoEm)));
  if (!visita) throw new Error("Visita sanitária não encontrada nesta unidade");
  const { caminho, sha256 } = await gravarArquivo(entrada.bytes);
  const [f] = await db.insert(visaVisitaFoto).values({
    visitaId: entrada.visitaId,
    enviadoPorId: ator.usuarioId,
    nome,
    descricao: descricao ?? null,
    extensao,
    tamanho: entrada.bytes.byteLength,
    sha256,
    caminho,
  }).returning();
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_visita_foto", entidadeId: f.id, acao: "INCLUSAO", depois: { visitaId: entrada.visitaId, nome, tamanho: f.tamanho } });
  return f;
}

export async function lerFotoVisita(db: Db, ator: Ator, fotoId: string) {
  exigir(ator.perfil, "vigilancia:ler");
  z.uuid().parse(fotoId);
  const [r] = await db.select({
    caminho: visaVisitaFoto.caminho,
    extensao: visaVisitaFoto.extensao,
    nome: visaVisitaFoto.nome,
  })
    .from(visaVisitaFoto)
    .innerJoin(visaVisita, eq(visaVisita.id, visaVisitaFoto.visitaId))
    .where(and(eq(visaVisitaFoto.id, fotoId), eq(visaVisita.unidadeId, ator.estabelecimentoId), isNull(visaVisitaFoto.excluidoEm), isNull(visaVisita.excluidoEm)));
  if (!r) throw new Error("Foto da visita não encontrada");
  const bytes = await readFile(caminhoAbsoluto(r.caminho));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "visa_visita_foto", entidadeId: fotoId, acao: "LEITURA" });
  return { bytes, mime: r.extensao === "png" ? "image/png" : "image/jpeg", nome: r.nome };
}
