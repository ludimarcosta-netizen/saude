"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { registrarInteracao } from "@/server/interacao";
import type { Estado } from "../../actions";

export async function registrar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const id = String(fd.get("cidadaoId") ?? "");
  try {
    await registrarInteracao(db, comoAtor(s), { cidadaoId: id, tipo: String(fd.get("tipo") ?? "") as never, observacao: String(fd.get("observacao") ?? ""), listaEsperaId: String(fd.get("listaEsperaId") ?? "") });
    revalidatePath(`/pacientes/${id}/interacoes`);
    return { ok: "Interação registrada." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
