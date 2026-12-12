"use server";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { solicitarImpressaoProntuario } from "@/server/prontuario-impressao";

export async function solicitar(cidadaoId: string, _: { erro?: string }, fd: FormData): Promise<{ erro?: string }> {
  const s = await exigirSessao();
  let protocolo: string;
  try { protocolo = await solicitarImpressaoProntuario(db, comoAtor(s), cidadaoId, String(fd.get("justificativa") ?? "")); }
  catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
  redirect(`/imprimir/prontuario/${cidadaoId}?protocolo=${protocolo}`);
}
