"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { alternarVeiculo, cadastrarVeiculo, registrarViagem } from "@/server/transporte";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

export async function novoVeiculo(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await cadastrarVeiculo(db, comoAtor(s), { ...Object.fromEntries(fd), terceirizado: fd.get("terceirizado") === "on" } as never);
    revalidatePath("/transporte");
    return { ok: "Veículo cadastrado." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function alternar(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await alternarVeiculo(db, comoAtor(s), String(fd.get("id")));
  revalidatePath("/transporte");
}

export async function novaViagem(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const passageiros: { cidadaoId: string; acompanhante: boolean }[] = [];
    for (const [campo, acompanhante] of [["passageiro", false], ["acompanhante", true]] as const) {
      for (const b of fd.getAll(campo).map(String).filter((x) => x.trim())) {
        const achados = await buscarCidadaos(db, comoAtor(s), b);
        if (achados.length !== 1) return { erro: `${achados.length === 0 ? "Paciente não encontrado" : "Mais de um paciente"}: "${b}" (use CNS ou CPF).` };
        passageiros.push({ cidadaoId: achados[0].id, acompanhante });
      }
    }
    const { passageiro: _p, acompanhante: _a, ...resto } = Object.fromEntries(fd);
    await registrarViagem(db, comoAtor(s), { ...resto, passageiros } as never);
    revalidatePath("/transporte");
    return { ok: "Viagem registrada." };
  } catch (e) { return { erro: msg(e) }; }
}
