"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { alterarCota, criarCota } from "@/server/agenda";
import { comoAtor, exigirSessao } from "@/server/auth";
import type { Estado } from "../../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

export async function novaCota(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await criarCota(db, comoAtor(s), Object.fromEntries(fd) as never); revalidatePath("/agenda/cotas"); return { ok: "Cota criada." }; }
  catch (e) { return { erro: msg(e) }; }
}

export async function alternarCota(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const acao = String(fd.get("acao"));
  const mudanca = acao === "ativar" ? { ativa: true } : acao === "desativar" ? { ativa: false } : acao === "bloquear" ? { bloqueia: true } : acao === "avisar" ? { bloqueia: false } : {};
  await alterarCota(db, comoAtor(s), String(fd.get("id")), mudanca);
  revalidatePath("/agenda/cotas");
}
