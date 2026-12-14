"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { excluirLocal, salvarLocal } from "@/server/locais";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  return mensagemErroPublica(e);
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
