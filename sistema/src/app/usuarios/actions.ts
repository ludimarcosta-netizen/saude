"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { atualizarProfissional } from "@/server/profissional";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

export async function salvarProfissional(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await atualizarProfissional(db, comoAtor(s), String(fd.get("usuarioId")), { cns: String(fd.get("cns") ?? ""), cbo: String(fd.get("cbo") ?? "") });
    revalidatePath("/usuarios");
    return { ok: "Salvo." };
  } catch (e) { return { erro: msg(e) }; }
}
