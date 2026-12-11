"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { atenderPedido, cancelarPedido, solicitarPedido } from "@/server/distribuicao";
import type { Estado } from "../../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

export async function pedir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const prods = fd.getAll("produtoId").map(String), qtds = fd.getAll("quantidade").map(String);
    const itens = prods.map((produtoId, i) => ({ produtoId, quantidade: qtds[i] })).filter((i) => i.produtoId);
    await solicitarPedido(db, comoAtor(s), { fornecedorId: String(fd.get("fornecedorId")), observacao: String(fd.get("observacao") ?? "") || undefined, itens } as never);
    revalidatePath("/estoque/pedidos");
    return { ok: "Pedido enviado." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function atender(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await atenderPedido(db, comoAtor(s), String(fd.get("id")));
  revalidatePath("/estoque/pedidos"); revalidatePath("/estoque");
}

export async function cancelar(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await cancelarPedido(db, comoAtor(s), String(fd.get("id")));
  revalidatePath("/estoque/pedidos");
}
