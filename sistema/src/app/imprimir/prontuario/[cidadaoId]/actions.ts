"use server";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { solicitarImpressaoProntuario } from "@/server/prontuario-impressao";

export async function solicitar(cidadaoId: string, _: { erro?: string }, fd: FormData): Promise<{ erro?: string }> {
  const s = await exigirSessao();
  let protocolo: string;
  try { protocolo = await solicitarImpressaoProntuario(db, comoAtor(s), cidadaoId, String(fd.get("justificativa") ?? "")); }
  catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
  redirect(`/imprimir/prontuario/${cidadaoId}?protocolo=${protocolo}`);
}
