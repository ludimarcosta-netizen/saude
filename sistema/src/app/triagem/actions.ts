"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { chamarParaTriagem, marcarFaltante, registrarChegada, registrarSaida } from "@/server/chegada-triagem";
import type { Estado } from "../pacientes/actions";

export async function chegada(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), String(fd.get("busca") ?? ""));
    if (achados.length === 0) return { erro: "Paciente não encontrado" };
    if (achados.length > 1) return { erro: "Mais de um paciente encontrado: informe o CNS ou CPF" };
    await registrarChegada(db, comoAtor(s), { cidadaoId: achados[0].id, acompanhante: String(fd.get("acompanhante") ?? "") });
    revalidatePath("/triagem");
    return { ok: "Chegada registrada." };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}
export async function acao(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const id = String(fd.get("id"));
  if (fd.get("acao") === "faltante") await marcarFaltante(db, comoAtor(s), id);
  else if (fd.get("acao") === "saida") await registrarSaida(db, comoAtor(s), id);
  revalidatePath("/triagem");
}

export async function chamarTriagem(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await chamarParaTriagem(db, comoAtor(s), String(fd.get("id") ?? ""), String(fd.get("local") ?? ""));
    revalidatePath("/triagem");
    return { ok: "Chamado." };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}
