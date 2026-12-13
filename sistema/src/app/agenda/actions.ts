"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { agendar, bloquearHorarios, liberarHorarios, transferirAgendamento, cancelarAgendamento, gerarHorarios, mudarSituacao } from "@/server/agenda";
import { avisoDeBloqueio, avisosDoPaciente } from "@/server/avisos";
import { buscarCidadaos } from "@/server/cidadao";
import { pode } from "@/server/rbac";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  return e instanceof Error ? e.message : "Erro inesperado";
}

export async function gerar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const n = await gerarHorarios(db, comoAtor(s), { ...Object.fromEntries(fd), profissionalId: s.usuarioId } as never);
    revalidatePath("/agenda");
    return { ok: `${n} horário(s) criado(s).` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function marcar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), String(fd.get("busca") ?? ""));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    await agendar(db, comoAtor(s), { horarioId: String(fd.get("horarioId")), cidadaoId: achados[0].id, urgencia: fd.get("urgencia") === "on", demandaImediata: fd.get("demandaImediata") === "on", encaixe: fd.get("encaixe") === "1", observacao: String(fd.get("observacao") ?? "") });
    revalidatePath("/agenda");
    const avisos = pode(s.perfil, "prontuario:ler") ? (await avisosDoPaciente(db, comoAtor(s), achados[0].id)).map((x) => x.texto) : [await avisoDeBloqueio(db, comoAtor(s), achados[0].id)].flatMap((x) => (x ? [x.texto] : []));
    return { ok: `Agendado: ${achados[0].nome}${avisos.length ? ` — Avisos: ${avisos.join("; ")}` : ""}` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function transferir(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await transferirAgendamento(db, comoAtor(s), String(fd.get("id")), String(fd.get("novoHorarioId")));
  revalidatePath("/agenda");
}

export async function cancelar(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await cancelarAgendamento(db, comoAtor(s), String(fd.get("id")), String(fd.get("motivo") ?? ""));
  revalidatePath("/agenda");
}

export async function situacao(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await mudarSituacao(db, comoAtor(s), String(fd.get("id")), String(fd.get("acao")) as never, (String(fd.get("risco") ?? "") || undefined) as never, String(fd.get("motivo") ?? ""));
  revalidatePath("/agenda");
}

export async function bloqueio(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const dados = Object.fromEntries(fd);
    if (dados.acao === "liberar") { const r = await liberarHorarios(db, comoAtor(s), dados as never); revalidatePath("/agenda"); return { ok: `${r.liberados} horário(s) liberado(s).` }; }
    const r = await bloquearHorarios(db, comoAtor(s), dados as never);
    revalidatePath("/agenda");
    return { ok: `${r.bloqueados} horário(s) bloqueado(s).${r.ocupados ? ` ${r.ocupados} com paciente marcado não foram bloqueados: remarque antes.` : ""}` };
  } catch (e) { return { erro: msg(e) }; }
}
