"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { redirect } from "next/navigation";
import { administrarDose, prescrever, receitaDeAlta, registrarEvolucao, suspender } from "@/server/hospitalar";
import type { Estado } from "../../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function novaEvolucao(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await registrarEvolucao(db, comoAtor(s), txt(fd, "internacaoId"), { texto: txt(fd, "texto") }); revalidatePath(`/internacao/${txt(fd, "internacaoId")}`); return { ok: "Evolução registrada." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function novaPrescricao(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await prescrever(db, comoAtor(s), txt(fd, "internacaoId"), { tipo: txt(fd, "tipo"), descricao: txt(fd, "descricao"), dose: txt(fd, "dose"), via: txt(fd, "via"), frequencia: txt(fd, "frequencia") }); revalidatePath(`/internacao/${txt(fd, "internacaoId")}`); return { ok: "Item prescrito." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function suspenderItem(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await suspender(db, comoAtor(s), txt(fd, "itemId"), txt(fd, "motivo")); revalidatePath(`/internacao/${txt(fd, "internacaoId")}`); return { ok: "Item suspenso." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function darDose(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await administrarDose(db, comoAtor(s), txt(fd, "itemId"), txt(fd, "observacao")); revalidatePath(`/internacao/${txt(fd, "internacaoId")}`); return { ok: "Dose registrada." }; }
  catch (e) { return { erro: msg(e) }; }
}

/** Gera a receita com os itens de prescrição de alta e abre a impressão. */
export async function gerarReceitaDeAlta(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const r = await receitaDeAlta(db, comoAtor(s), txt(fd, "internacaoId"));
  redirect(`/imprimir/receita/${r.id}`);
}
