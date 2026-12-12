"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { alternarConvenio, cadastrarConvenio } from "@/server/convenio";
import type { Estado } from "../pacientes/actions";

export async function novoConvenio(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await cadastrarConvenio(db, comoAtor(s), { nome: String(fd.get("nome") ?? ""), codigoAns: String(fd.get("codigoAns") ?? ""), restrito: fd.get("restrito") === "on", usoHospitalar: fd.get("usoHospitalar") === "on" });
    revalidatePath("/convenios");
    return { ok: "Convênio cadastrado." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
export async function alternar(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await alternarConvenio(db, comoAtor(s), String(fd.get("id")));
  revalidatePath("/convenios");
}
