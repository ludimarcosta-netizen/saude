"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { acertarEstoque, corrigirLote, criarProduto, definirValorEstoque, dispensar, registrarEntrada } from "@/server/estoque";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  return mensagemErroPublica(e);
}
const dados = (fd: FormData) => Object.fromEntries(fd) as never;

export async function novoProduto(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await criarProduto(db, comoAtor(s), { ...Object.fromEntries(fd), controlado: fd.get("controlado") === "on" } as never); revalidatePath("/estoque"); return { ok: "Produto cadastrado." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function entrada(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await registrarEntrada(db, comoAtor(s), dados(fd)); revalidatePath("/estoque"); return { ok: "Entrada registrada." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function dispensa(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), String(fd.get("busca") ?? ""));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    const usados = await dispensar(db, comoAtor(s), {
      produtoId: String(fd.get("produtoId")),
      cidadaoId: achados[0].id,
      quantidade: String(fd.get("quantidade")),
      prescritorId: String(fd.get("prescritorId") ?? ""),
      receitaId: String(fd.get("receitaId") ?? "") || undefined,
      duracaoDias: String(fd.get("duracaoDias") ?? "") || undefined,
    });
    revalidatePath("/estoque");
    return { ok: `Dispensado para ${achados[0].nome}: ${usados.map((u) => `${u.quantidade} (lote ${u.lote})`).join(", ")}` };
  } catch (e) { return { erro: msg(e) }; }
}
export async function acerto(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const r = await acertarEstoque(db, comoAtor(s), dados(fd));
    revalidatePath("/estoque");
    return { ok: `Saldo do lote acertado: ${r.anterior} → ${r.atual}.` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function corrigir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const l = await corrigirLote(db, comoAtor(s), dados(fd));
    revalidatePath("/estoque");
    return { ok: `Lote corrigido: ${l.lote}, validade ${l.validade.split("-").reverse().join("/")}.` };
  } catch (e) { return { erro: msg(e) }; }
}

/** Liga ou desliga o controle de valores (R$) do estoque da unidade. */
export async function alternarValorEstoque(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await definirValorEstoque(db, comoAtor(s), fd.get("ativar") === "1");
  revalidatePath("/estoque");
}
