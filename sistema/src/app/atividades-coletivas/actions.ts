"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { adicionarParticipante, excluirAtividade, registrarAtividade, removerParticipante } from "@/server/atividade-coletiva";
import type { Estado } from "../pacientes/actions";

const msg = (e: unknown) => (e && typeof e === "object" && "issues" in e ? (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ") : e instanceof Error ? e.message : "Erro inesperado");
const marca = (fd: FormData, k: string) => fd.getAll(k).map(String);

export async function registrar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  let id = "";
  try {
    const inep = String(fd.get("inep") ?? "").trim(), pse = fd.get("pse") === "on", marcadores = marca(fd, "marcador");
    const a = await registrarAtividade(db, comoAtor(s), {
      data: String(fd.get("data") ?? ""), procedimento: String(fd.get("procedimento") ?? ""), profissionalId: String(fd.get("profissionalId") ?? ""), profissionaisApoio: marca(fd, "apoio"),
      quantidade: String(fd.get("quantidade") ?? "") as never, cbo: String(fd.get("cbo") ?? ""), faixaIdade: String(fd.get("faixaIdade") ?? ""), agravos: marca(fd, "agravos") as never, publicoAlvo: marca(fd, "publico") as never, observacao: String(fd.get("observacao") ?? ""),
      pse: pse || fd.get("turno") || marcadores.length ? { setor: pse ? ((String(fd.get("setor") ?? "") || undefined) as never) : undefined, inep: pse ? inep : "", turno: fd.get("turno") ? Number(fd.get("turno")) : undefined, marcadores } : undefined, // pse.marcadores guarda também práticas e temas, como o SIGSS
    });
    id = a.id;
  } catch (e) { return { erro: msg(e) }; }
  revalidatePath("/atividades-coletivas");
  redirect(`/atividades-coletivas/${id}`);
}

export async function participante(atividadeId: string, _: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), String(fd.get("busca") ?? ""));
    if (achados.length === 0) return { erro: "Paciente não encontrado" };
    if (achados.length > 1) return { erro: "Mais de um paciente encontrado: informe o CNS ou CPF" };
    await adicionarParticipante(db, comoAtor(s), atividadeId, { cidadaoId: achados[0].id, pesoKg: String(fd.get("pesoKg") ?? "") as never, alturaCm: String(fd.get("alturaCm") ?? "") as never, avaliacaoAlterada: fd.get("avaliacaoAlterada") === "on", cessouFumo: fd.get("cessouFumo") === "on", abandonouGrupo: fd.get("abandonouGrupo") === "on", sessao: String(fd.get("sessao") ?? "") });
    revalidatePath(`/atividades-coletivas/${atividadeId}`);
    return { ok: "Participante incluído." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function remover(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const a = String(fd.get("atividadeId") ?? "");
  await removerParticipante(db, comoAtor(s), a, String(fd.get("id") ?? ""));
  revalidatePath(`/atividades-coletivas/${a}`);
}

export async function excluir(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await excluirAtividade(db, comoAtor(s), String(fd.get("id") ?? ""));
  revalidatePath("/atividades-coletivas");
  redirect("/atividades-coletivas");
}
