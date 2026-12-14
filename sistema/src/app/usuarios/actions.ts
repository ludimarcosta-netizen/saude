"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { atualizarProfissional } from "@/server/profissional";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  return mensagemErroPublica(e);
}

export async function salvarProfissional(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await atualizarProfissional(db, comoAtor(s), String(fd.get("usuarioId")), { cns: String(fd.get("cns") ?? ""), cbo: String(fd.get("cbo") ?? "") });
    revalidatePath("/usuarios");
    return { ok: "Salvo." };
  } catch (e) { return { erro: msg(e) }; }
}
