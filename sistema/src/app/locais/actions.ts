"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { excluirLocal, salvarLocal } from "@/server/locais";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

export async function gravarLocal(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await salvarLocal(db, comoAtor(s), { nome: String(fd.get("nome") ?? ""), cor: String(fd.get("cor") ?? "") }); revalidatePath("/locais"); return { ok: "Local gravado." }; }
  catch (e) { return { erro: msg(e) }; }
}

export async function removerLocal(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await excluirLocal(db, comoAtor(s), String(fd.get("id")));
  revalidatePath("/locais");
}
