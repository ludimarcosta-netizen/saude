"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { agendar, anotar, cancelarChegada, chamar, concluir, encerrar, excluirFila, excluirSolicitacao, registrarChegada, registrarEvasao, registrarSolicitacao, salvarFila } from "@/server/recepcao";
import type { Estado } from "../pacientes/actions";

const msg = (e: unknown) => (e && typeof e === "object" && "issues" in e ? (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") : e instanceof Error ? e.message : "Erro inesperado");
const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const voltaSegura = (v: string) => (v.startsWith("/recepcao") ? v : "/recepcao");

export async function solicitar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const ator = comoAtor(s);
    const achados = await buscarCidadaos(db, ator, texto(fd, "busca"));
    if (achados.length === 0) return { erro: "Paciente não encontrado" };
    if (achados.length > 1) return { erro: "Mais de um paciente encontrado: informe o CNS ou CPF" };
    await registrarSolicitacao(db, ator, { filaId: texto(fd, "filaId"), cidadaoId: achados[0].id, procedimento: texto(fd, "procedimento"), observacao: texto(fd, "observacao"), agendamentoData: texto(fd, "data"), agendamentoHora: texto(fd, "hora") });
  } catch (e) { return { erro: msg(e) }; }
  revalidatePath("/recepcao");
  return { ok: "Solicitação registrada." };
}

/** Ações da linha da lista: erro volta para a própria lista na mensagem de topo. */
export async function linha(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const ator = comoAtor(s), id = texto(fd, "id"), volta = voltaSegura(texto(fd, "volta")), qual = texto(fd, "acao");
  let erro = "";
  try {
    if (qual === "agendar") await agendar(db, ator, id, texto(fd, "data"), texto(fd, "hora"));
    else if (qual === "chegou") await registrarChegada(db, ator, id);
    else if (qual === "cancelar-chegada") await cancelarChegada(db, ator, id);
    else if (qual === "chamar") await chamar(db, ator, id, texto(fd, "local"));
    else if (qual === "atendido") await concluir(db, ator, id, texto(fd, "executor") || undefined);
    else if (qual === "evadiu") await registrarEvasao(db, ator, id);
    else if (qual === "encerrar") await encerrar(db, ator, id, texto(fd, "motivo"));
    else if (qual === "excluir") await excluirSolicitacao(db, ator, id);
    else erro = "Ação desconhecida";
  } catch (e) { erro = msg(e); }
  revalidatePath("/recepcao");
  if (erro) redirect(`${volta}${volta.includes("?") ? "&" : "?"}erro=${encodeURIComponent(erro)}`);
  redirect(volta);
}

export async function observacao(id: string, _: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await anotar(db, comoAtor(s), id, texto(fd, "texto")); } catch (e) { return { erro: msg(e) }; }
  revalidatePath(`/recepcao/${id}`);
  return { ok: "Observação registrada." };
}

export async function gravarFila(id: string | undefined, _: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const procs = texto(fd, "procedimentos").split(/[\s,;]+/).filter(Boolean);
    await salvarFila(db, comoAtor(s), { tipo: texto(fd, "tipo") as never, nome: texto(fd, "nome"), cor: texto(fd, "cor"), ativo: fd.get("ativo") === "on", procedimentos: procs }, id);
  } catch (e) { return { erro: msg(e) }; }
  revalidatePath("/recepcao/filas");
  return { ok: id ? "Fila atualizada." : "Fila cadastrada." };
}

export async function apagarFila(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  let erro = "";
  try { await excluirFila(db, comoAtor(s), texto(fd, "id")); } catch (e) { erro = msg(e); }
  revalidatePath("/recepcao/filas");
  if (erro) redirect(`/recepcao/filas?erro=${encodeURIComponent(erro)}`);
}
