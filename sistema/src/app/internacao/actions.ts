"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { criarLeito, darAlta, internar, transferir, transferirResponsavel, MOTIVOS_ALTA } from "@/server/internacao";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  // Erro do banco (SQL e parâmetros) nunca vai para a tela.
  if (e instanceof Error && /^Failed query|duplicate key|violates/i.test(e.message)) return "Não foi possível concluir: já existe um registro igual ou os dados são inválidos.";
  return e instanceof Error ? e.message : "Erro inesperado";
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function novoLeito(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await criarLeito(db, comoAtor(s), { codigo: txt(fd, "codigo"), setor: txt(fd, "setor"), tipo: (txt(fd, "tipo") || "ENFERMARIA") as never }); revalidatePath("/internacao"); return { ok: "Leito cadastrado." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function admitir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    const respBusca = txt(fd, "responsavel");
    let responsavelId: string | undefined;
    if (respBusca) {
      const r = await buscarCidadaos(db, comoAtor(s), respBusca);
      if (r.length !== 1) return { erro: r.length === 0 ? "Responsável não encontrado." : "Mais de um responsável: informe CNS ou CPF." };
      responsavelId = r[0].id;
    }
    await internar(db, comoAtor(s), { responsavelId, sintomas: txt(fd, "sintomas"), justificativaInternacao: txt(fd, "justificativaInternacao"), resultadosProvas: txt(fd, "resultadosProvas"), diagnosticoInicial: txt(fd, "diagnosticoInicial"), cidadaoId: achados[0].id, leitoId: txt(fd, "leitoId"), carater: txt(fd, "carater") as never, cidPrincipal: txt(fd, "cidPrincipal"), procedimentoSolicitado: txt(fd, "procedimentoSolicitado"), cidSecundario: txt(fd, "cidSecundario"), cidCausasAssociadas: txt(fd, "cidCausasAssociadas"), tipoAcidente: txt(fd, "tipoAcidente") as never, clinica: txt(fd, "clinica"), observacao: txt(fd, "observacao") });
    revalidatePath("/internacao");
    return { ok: `${achados[0].nome} internado(a).` };
  } catch (e) { return { erro: msg(e) }; }
}
export async function transferencia(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await transferir(db, comoAtor(s), txt(fd, "internacaoId"), txt(fd, "leitoDestinoId")); revalidatePath("/internacao"); return { ok: "Paciente transferido." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function alta(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const motivo = txt(fd, "motivo");
    if (!(MOTIVOS_ALTA as readonly string[]).includes(motivo) && !/^\d{2}$/.test(motivo)) return { erro: "Tipo de saída inválido." };
    await darAlta(db, comoAtor(s), txt(fd, "internacaoId"), motivo, { tipoObito: txt(fd, "tipoObito"), cidCausaMorte: txt(fd, "cidCausaMorte"), cidPrincipal: txt(fd, "cidPrincipal"), cidSecundario: txt(fd, "cidSecundario"), cidCausasAssociadas: txt(fd, "cidCausasAssociadas"), observacao: txt(fd, "observacao") } as never);
    revalidatePath("/internacao");
    return { ok: "Alta registrada." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function trocarResponsavel(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await transferirResponsavel(db, comoAtor(s), txt(fd, "internacaoId"), txt(fd, "medicoId"));
    revalidatePath("/internacao");
    return { ok: "Profissional responsável transferido." };
  } catch (e) { return { erro: msg(e) }; }
}
