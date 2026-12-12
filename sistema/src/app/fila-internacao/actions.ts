"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { alternarObservacao, excluirDaFila, incluirNaFila, marcarInternado } from "@/server/fila-internacao";
import { buscarCidadaos } from "@/server/cidadao";
import type { Estado } from "../pacientes/actions";

export async function incluir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), String(fd.get("busca") ?? ""));
    if (achados.length === 0) return { erro: "Paciente não encontrado" };
    if (achados.length > 1) return { erro: "Mais de um paciente encontrado: informe o CNS ou CPF" };
    await incluirNaFila(db, comoAtor(s), { cidadaoId: achados[0].id, observacao: String(fd.get("observacao") ?? ""), emObservacao: fd.get("emObservacao") === "on" });
    revalidatePath("/fila-internacao");
    return { ok: "Paciente incluído na fila." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
export async function acao(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const id = String(fd.get("id")), a = comoAtor(s);
  const qual = String(fd.get("acao"));
  if (qual === "internar") await marcarInternado(db, a, id);
  else if (qual === "excluir") await excluirDaFila(db, a, id);
  else if (qual === "observacao") await alternarObservacao(db, a, id);
  revalidatePath("/fila-internacao");
}
