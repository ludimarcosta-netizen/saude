"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { alterarRisco, encerrarGestacao, gestacoesDoCidadao, registrarConsultaPreNatal, registrarGestacao } from "@/server/gestacao";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  if (e && typeof e === "object" && "issues" in e) return (e as { issues: { message: string }[] }).issues.map((i) => i.message).join("; ");
  if (e instanceof Error && /^Failed query|duplicate key|violates/i.test(e.message)) return "Não foi possível concluir: dados inválidos ou registro já existente.";
  return e instanceof Error ? e.message : "Erro inesperado";
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function registrar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrada." : "Mais de uma paciente: informe CNS ou CPF." };
    await registrarGestacao(db, comoAtor(s), { ...Object.fromEntries(fd), antecedentes: fd.getAll("antecedentes"), fatoresRisco: fd.getAll("fatoresRisco"), cidadaoId: achados[0].id } as never);
    revalidatePath("/prenatal");
    return { ok: `Gestação registrada: ${achados[0].nome}` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function acao(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const id = txt(fd, "id");
  if (txt(fd, "risco")) await alterarRisco(db, comoAtor(s), id, txt(fd, "risco"));
  if (txt(fd, "desfecho")) await encerrarGestacao(db, comoAtor(s), id, { desfecho: txt(fd, "desfecho"), data: txt(fd, "data"), localParto: txt(fd, "localParto"), intercorrencias: fd.getAll("intercorrencias").map(String) });
  revalidatePath("/prenatal");
}

export async function consulta(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrada." : "Mais de uma paciente: informe CNS ou CPF." };
    const ativa = (await gestacoesDoCidadao(db, comoAtor(s), achados[0].id)).find((g) => g.status === "ATIVA" && g.estabelecimentoId === s.estabelecimentoId);
    if (!ativa) return { erro: "Esta paciente não tem gestação ativa nesta unidade." };
    await registrarConsultaPreNatal(db, comoAtor(s), { ...Object.fromEntries(fd), gestacaoId: ativa.id } as never);
    revalidatePath("/prenatal");
    return { ok: `Consulta registrada: ${achados[0].nome}` };
  } catch (e) { return { erro: msg(e) }; }
}
