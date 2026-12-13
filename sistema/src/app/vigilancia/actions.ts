"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { CLASSIFICACOES, classificar, notificar, registrarInvestigacao } from "@/server/vigilancia";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function notificarAgravo(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    await notificar(db, comoAtor(s), { cidadaoId: achados[0].id, cid10: txt(fd, "cid10"), prazo: txt(fd, "prazo") as never, dataSintomas: txt(fd, "dataSintomas"), observacao: txt(fd, "observacao") });
    revalidatePath("/vigilancia");
    return { ok: `Notificação registrada para ${achados[0].nome}.` };
  } catch (e) { return { erro: msg(e) }; }
}
export async function classificarAgravo(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const c = txt(fd, "classificacao");
    if (!(CLASSIFICACOES as readonly string[]).includes(c)) return { erro: "Classificação inválida." };
    await classificar(db, comoAtor(s), txt(fd, "id"), c as (typeof CLASSIFICACOES)[number]);
    revalidatePath("/vigilancia");
    return { ok: "Classificação registrada." };
  } catch (e) { return { erro: msg(e) }; }
}
export async function investigarAgravo(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await registrarInvestigacao(db, comoAtor(s), txt(fd, "id"), { dataInvestigacao: txt(fd, "dataInvestigacao"), resultado: txt(fd, "resultado") });
    revalidatePath("/vigilancia");
    return { ok: "Investigação registrada." };
  } catch (e) { return { erro: msg(e) }; }
}
