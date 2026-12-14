"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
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
    return { erro: mensagemErroPublica(e) };
  }
}
