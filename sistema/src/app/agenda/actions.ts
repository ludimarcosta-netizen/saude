"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { agendar, bloquearHorarios, cancelarAgendamento, criarGradeSemanal, desativarGradeSemanal, gerarHorarios, gerarHorariosDaGrade, liberarHorarios, mudarSituacao, transferirAgendamento } from "@/server/agenda";
import { avisoDeBloqueio, avisosDoPaciente } from "@/server/avisos";
import { buscarCidadaos } from "@/server/cidadao";
import { pode } from "@/server/rbac";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  return mensagemErroPublica(e);
}

export async function gerar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const prof = String(fd.get("profissionalId") ?? "").trim() || s.usuarioId;
    const n = await gerarHorarios(db, comoAtor(s), { ...Object.fromEntries(fd), profissionalId: prof } as never);
    revalidatePath("/agenda");
    return { ok: `${n} horário(s) criado(s).` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function criarGrade(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const prof = String(fd.get("profissionalId") ?? "").trim() || s.usuarioId;
    await criarGradeSemanal(db, comoAtor(s), { ...Object.fromEntries(fd), profissionalId: prof } as never);
    revalidatePath("/agenda");
    return { ok: "Horário semanal cadastrado na grade." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function desativarGrade(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await desativarGradeSemanal(db, comoAtor(s), String(fd.get("id") ?? ""));
  revalidatePath("/agenda");
}

export async function gerarDaGrade(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const r = await gerarHorariosDaGrade(db, comoAtor(s), {
      de: String(fd.get("de") ?? ""),
      ate: String(fd.get("ate") ?? ""),
      profissionalId: String(fd.get("profissionalId") ?? "").trim() || undefined,
    });
    revalidatePath("/agenda");
    return { ok: `${r.criados} horário(s) gerado(s) em ${r.diasProcessados} dia(s) (${r.gradesAplicadas} faixa(s) aplicada(s)).` };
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
