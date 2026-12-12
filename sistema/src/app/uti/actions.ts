"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { registrarEscore } from "@/server/uti";
import type { Estado } from "../pacientes/actions";

export async function escore(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await registrarEscore(db, comoAtor(s), { internacaoId: String(fd.get("internacaoId") ?? ""), tipo: String(fd.get("tipo") ?? "") as never, valor: String(fd.get("valor") ?? "") as never });
    revalidatePath("/uti");
    return { ok: "Escore registrado." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
