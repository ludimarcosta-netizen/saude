"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { agendarCirurgia, cancelarCirurgia, concluirCirurgia, confirmarChecklist, criarSala, iniciarCirurgia, type EtapaChecklist } from "@/server/cirurgia";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  // Erro do banco (SQL e parâmetros) nunca vai para a tela.
  if (e instanceof Error && /^Failed query|duplicate key|violates/i.test(e.message)) return "Não foi possível concluir: já existe um registro igual ou os dados são inválidos.";
  return e instanceof Error ? e.message : "Erro inesperado";
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function novaSala(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await criarSala(db, comoAtor(s), { codigo: txt(fd, "codigo"), nome: txt(fd, "nome") }); revalidatePath("/cirurgia"); return { ok: "Sala cadastrada." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function agendar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    // o campo datetime-local vem sem fuso: interpreta como horário de Brasília
    await agendarCirurgia(db, comoAtor(s), { cidadaoId: achados[0].id, salaId: txt(fd, "salaId"), procedimento: txt(fd, "procedimento"), cid10: txt(fd, "cid10"), anestesia: txt(fd, "anestesia") as never, inicioPrevisto: new Date(`${txt(fd, "inicio")}:00-03:00`), duracaoMin: Number(txt(fd, "duracao")) });
    revalidatePath("/cirurgia");
    return { ok: "Cirurgia agendada." };
  } catch (e) { return { erro: msg(e) }; }
}
export async function etapa(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const acao = txt(fd, "acao"), id = txt(fd, "id");
  try {
    if (acao === "iniciar") await iniciarCirurgia(db, comoAtor(s), id);
    else if (acao === "concluir") await concluirCirurgia(db, comoAtor(s), id);
    else if (acao === "cancelar") await cancelarCirurgia(db, comoAtor(s), id, txt(fd, "motivo"));
    else await confirmarChecklist(db, comoAtor(s), id, acao as EtapaChecklist);
    revalidatePath("/cirurgia");
    return { ok: "Registrado." };
  } catch (e) { return { erro: msg(e) }; }
}
