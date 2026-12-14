"use server";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { reclassificarRisco } from "@/server/fila-integrada";
import type { Estado } from "../../../pacientes/actions";

export async function reclassificar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await reclassificarRisco(db, comoAtor(s), String(fd.get("id") ?? ""), String(fd.get("risco") ?? ""));
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: "Escolha o novo risco" };
    return { erro: mensagemErroPublica(e) };
  }
  redirect("/integrada");
}
