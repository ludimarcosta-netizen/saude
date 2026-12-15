"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chamarPaciente } from "@/server/fila-integrada";
import { definirLocalPresenca } from "@/server/presenca";
import type { Estado } from "../pacientes/actions";

export async function chamar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await chamarPaciente(db, comoAtor(s), String(fd.get("id") ?? ""), String(fd.get("local") ?? ""));
    revalidatePath("/integrada");
    return { ok: "Chamado." };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}

export async function definirConsultorio(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await definirLocalPresenca(db, comoAtor(s), String(fd.get("local") ?? ""));
    revalidatePath("/integrada");
    revalidatePath("/pacientes");
    return { ok: "Consultório atualizado." };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}
