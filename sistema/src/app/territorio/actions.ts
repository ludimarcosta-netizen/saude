"use server";
import { and, inArray, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { cidadao } from "@/db/schema";
import { limparDigitos } from "@/lib/domain/cpf";
import { comoAtor, exigirSessao } from "@/server/auth";
import { registrarRiscoFamiliar } from "@/server/risco-familiar";
import { adicionarMembro, atualizarDomicilio, criarEquipe, criarFamilia, encerrarMembro } from "@/server/territorio";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

/** Resolve uma lista de CPF/CNS (separados por vírgula, espaço ou quebra de linha) em ids de cidadão; exige um achado por documento. */
async function resolver(docs: string[]): Promise<string[]> {
  if (!docs.length) return [];
  const rs = await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns }).from(cidadao).where(and(isNull(cidadao.excluidoEm), or(inArray(cidadao.cpf, docs), inArray(cidadao.cns, docs))));
  return docs.map((d) => { const c = rs.find((x) => x.cpf === d || x.cns === d); if (!c) throw new Error(`Cidadão não encontrado: ${d}`); return c.id; });
}

export async function novaFamilia(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const docs = (v: FormDataEntryValue | null) => String(v ?? "").split(/[\s,;]+/).map(limparDigitos).filter(Boolean);
    const [responsavelId] = await resolver(docs(fd.get("responsavel")).slice(0, 1));
    if (!responsavelId) throw new Error("Informe o CPF ou CNS do responsável");
    const membrosIds = await resolver(docs(fd.get("membros")));
    const campo = (n: string) => String(fd.get(n) ?? "");
    await criarFamilia(db, comoAtor(s), { responsavelId, membrosIds, numero: campo("numero") || undefined, bolsaFamilia: fd.get("bolsaFamilia") === "on", endereco: { cep: campo("cep"), logradouro: campo("logradouro"), numero: campo("numeroEnd"), complemento: campo("complemento"), bairro: campo("bairro") }, microarea: campo("microarea"), tipoImovel: campo("tipoImovel"), localizacao: campo("localizacao"), situacaoMoradia: campo("situacaoMoradia") } as never);
    revalidatePath("/territorio");
    return { ok: "Família cadastrada." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function salvarDomicilio(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const c = (n: string) => String(fd.get(n) ?? "");
    await atualizarDomicilio(db, comoAtor(s), c("domicilioId"), { microarea: c("microarea"), tipoImovel: c("tipoImovel"), localizacao: c("localizacao"), situacaoMoradia: c("situacaoMoradia") } as never);
    revalidatePath("/pacientes");
    return { ok: "Dados do domicílio salvos." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function riscoFamiliarAcao(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const r = await registrarRiscoFamiliar(db, comoAtor(s), Object.fromEntries(fd) as never);
    revalidatePath("/territorio");
    return { ok: `Risco ${r.risco} (escore ${r.escore}).` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function novaEquipe(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const e = await criarEquipe(db, comoAtor(s), { ine: String(fd.get("ine") ?? "").replace(/\D/g, ""), nome: String(fd.get("nome") ?? "") });
    revalidatePath("/territorio");
    return { ok: `Equipe cadastrada: ${e.nome}` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function novoMembro(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await adicionarMembro(db, comoAtor(s), { equipeId: String(fd.get("equipeId") ?? ""), usuarioId: String(fd.get("usuarioId") ?? ""), microarea: String(fd.get("microarea") ?? ""), equipeMinima: fd.get("equipeMinima") === "on", entradaEm: String(fd.get("entradaEm") ?? "") });
    revalidatePath("/territorio");
    return { ok: "Membro adicionado." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function sairDaEquipe(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await encerrarMembro(db, comoAtor(s), String(fd.get("id") ?? ""), String(fd.get("saidaEm") ?? ""));
  revalidatePath("/territorio");
}
