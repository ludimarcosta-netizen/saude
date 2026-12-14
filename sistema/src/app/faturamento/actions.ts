"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { fecharCompetenciaBpa } from "@/server/faturamento";
import type { Estado } from "../pacientes/actions";

export async function fecharCompetencia(_prev: Estado, fd: FormData): Promise<Estado> {
  try {
    const s = await exigirSessao();
    const competencia = String(fd.get("competencia") ?? "");
    const r = await fecharCompetenciaBpa(db, comoAtor(s), competencia);
    revalidatePath("/faturamento");
    return { ok: `Competência fechada (${r.linhasFechadas} registro(s) vinculados ao lote).` };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}
