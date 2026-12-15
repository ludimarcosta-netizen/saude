"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import {
  administrarDose,
  chamarParaMedicacao,
  darAltaObservacao,
  suspenderMedicacao,
} from "@/server/pronto-atendimento";
import type { Estado } from "../pacientes/actions";

export async function darDosePa(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await administrarDose(db, comoAtor(s), String(fd.get("id") ?? ""));
  revalidatePath("/pronto-atendimento");
}

export async function suspenderPa(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await suspenderMedicacao(db, comoAtor(s), String(fd.get("id") ?? ""));
  revalidatePath("/pronto-atendimento");
}

export async function altaObsPa(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await darAltaObservacao(db, comoAtor(s), String(fd.get("agendamentoId") ?? ""));
  revalidatePath("/pronto-atendimento");
  revalidatePath("/agenda");
}

export async function chamarPa(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await chamarParaMedicacao(db, comoAtor(s), String(fd.get("cidadaoId") ?? ""), String(fd.get("local") ?? ""));
    revalidatePath("/pronto-atendimento");
    revalidatePath("/painel");
    return { ok: "Chamado no painel." };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}
