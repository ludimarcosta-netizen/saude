"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { desfazerUnificacao, unificarCadastros } from "@/server/unificacao";

const msg = (e: unknown) => mensagemErroPublica(e);

export async function unificar(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const destino = String(fd.get("destinoId") ?? "");
  let resultado = "";
  try {
    const r = await unificarCadastros(db, comoAtor(s), { destinoId: destino, origemId: String(fd.get("origemId") ?? ""), motivo: String(fd.get("motivo") ?? "") });
    resultado = `ok=${encodeURIComponent(`Cadastros unificados: ${r.totalMovidos} registro(s) movido(s).`)}`;
  } catch (e) { resultado = `erro=${encodeURIComponent(msg(e))}&destino=${destino}&origem=${String(fd.get("origemId") ?? "")}`; }
  revalidatePath("/pacientes/unificar");
  redirect(`/pacientes/unificar?${resultado}`);
}

export async function desfazer(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  let resultado = "";
  try { const r = await desfazerUnificacao(db, comoAtor(s), String(fd.get("id") ?? "")); resultado = `ok=${encodeURIComponent(`Unificação desfeita: ${r.devolvidos} registro(s) devolvido(s).`)}`; }
  catch (e) { resultado = `erro=${encodeURIComponent(msg(e))}`; }
  revalidatePath("/pacientes/unificar");
  redirect(`/pacientes/unificar?${resultado}`);
}
