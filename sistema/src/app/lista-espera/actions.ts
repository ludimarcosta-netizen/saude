"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { excluirDaLista, finalizarEspera, incluirNaLista, marcarAgendado } from "@/server/lista-espera";
import type { Estado } from "../pacientes/actions";

const t = (fd: FormData, k: string) => String(fd.get(k) ?? "");
export async function incluir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), t(fd, "busca"));
    if (achados.length === 0) return { erro: "Paciente não encontrado" };
    if (achados.length > 1) return { erro: "Mais de um paciente encontrado: informe o CNS ou CPF" };
    await incluirNaLista(db, comoAtor(s), { cidadaoId: achados[0].id, tipo: t(fd, "tipo") as never, gravidade: t(fd, "gravidade") as never, cbo: t(fd, "cbo"), cboNome: t(fd, "cboNome"), profissionalDestino: t(fd, "profissionalDestino"), procedimento: t(fd, "procedimento"),
      cid10: t(fd, "cid10"), dataProvavel: t(fd, "dataProvavel"), motivoReferencia: t(fd, "motivoReferencia"), justificativa: t(fd, "justificativa"), sintomas: t(fd, "sintomas"), resultadosProvas: t(fd, "resultadosProvas"), observacao: t(fd, "observacao") });
    revalidatePath("/lista-espera");
    return { ok: "Incluído na lista de espera." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
export async function agir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const id = t(fd, "id"), a = comoAtor(s), q = t(fd, "acao");
    if (q === "agendar") await marcarAgendado(db, a, id);
    else if (q === "finalizar") await finalizarEspera(db, a, id, t(fd, "motivo"), t(fd, "justificativa"));
    else if (q === "excluir") await excluirDaLista(db, a, id, t(fd, "motivo"), t(fd, "justificativa"));
    revalidatePath("/lista-espera");
    return { ok: "Atualizado." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
