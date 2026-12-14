"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { chamarProxima, emitirSenha, encerrarSenha, rotuloSenha } from "@/server/fila";
import type { Estado } from "../pacientes/actions";

const erro = (e: unknown) => mensagemErroPublica(e);

export async function emitir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { const x = await emitirSenha(db, comoAtor(s), fd.get("prioridade") === "1"); revalidatePath("/fila"); return { ok: `Senha ${rotuloSenha(x)} emitida.` }; }
  catch (e) { return { erro: erro(e) }; }
}
export async function chamar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const x = await chamarProxima(db, comoAtor(s), String(fd.get("guiche") ?? ""));
    revalidatePath("/fila"); revalidatePath("/painel");
    return x ? { ok: `Chamando ${rotuloSenha(x)} no guichê ${x.guiche}.` } : { erro: "Não há senhas aguardando." };
  } catch (e) { return { erro: erro(e) }; }
}
export async function encerrar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await encerrarSenha(db, comoAtor(s), String(fd.get("id") ?? ""), fd.get("desfecho") === "AUSENTE" ? "AUSENTE" : "ATENDIDA"); revalidatePath("/fila"); revalidatePath("/painel"); return { ok: "Senha encerrada." }; }
  catch (e) { return { erro: erro(e) }; }
}
