"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { agendar, cancelar, concluir, solicitar } from "@/server/regulacao";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function novoEncaminhamento(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    await solicitar(db, comoAtor(s), { cidadaoId: achados[0].id, especialidade: txt(fd, "especialidade"), procedimento: txt(fd, "procedimento"), cid10: txt(fd, "cid10"), risco: txt(fd, "risco") as never, justificativa: txt(fd, "justificativa") });
    revalidatePath("/regulacao");
    return { ok: `Encaminhamento registrado para ${achados[0].nome}.` };
  } catch (e) { return { erro: msg(e) }; }
}
export async function agendarEnc(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await agendar(db, comoAtor(s), txt(fd, "id"), { destino: txt(fd, "destino"), dataAgendada: txt(fd, "dataAgendada") }); revalidatePath("/regulacao"); return { ok: "Agendado." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function concluirEnc(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await concluir(db, comoAtor(s), txt(fd, "id")); revalidatePath("/regulacao"); return { ok: "Concluído." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function cancelarEnc(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await cancelar(db, comoAtor(s), txt(fd, "id"), txt(fd, "motivo")); revalidatePath("/regulacao"); return { ok: "Cancelado." }; }
  catch (e) { return { erro: msg(e) }; }
}
