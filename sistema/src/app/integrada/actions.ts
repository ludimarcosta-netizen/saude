"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chamarPaciente } from "@/server/fila-integrada";
import type { Estado } from "../pacientes/actions";

export async function chamar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await chamarPaciente(db, comoAtor(s), String(fd.get("id") ?? ""), String(fd.get("local") ?? ""));
    revalidatePath("/integrada");
    return { ok: "Chamado." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
