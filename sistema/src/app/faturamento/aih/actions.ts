"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { salvarDadosAih } from "@/server/aih";
import { comoAtor, exigirSessao } from "@/server/auth";
import type { Estado } from "../../pacientes/actions";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const CAMPOS = ["numeroAih", "orgaoEmissor", "municipioHospital", "especialidade", "modalidade", "dataEmissao", "procedimentoRealizado", "motivoSaida", "docMedicoSolicitante", "docMedicoResponsavel", "docDiretorClinico", "docAutorizador", "racaCor", "nacionalidade", "tipoLogradouro", "logradouro", "numeroEndereco", "complemento", "bairro", "municipioResidencia", "uf", "cep", "prontuario", "nomeResponsavel", "telefone", "cboProfissional"] as const;

export async function salvarAih(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const dados: Record<string, string | undefined> = {};
    for (const c of CAMPOS) { const v = txt(fd, c).trim(); dados[c] = v === "" ? undefined : v; }
    await salvarDadosAih(db, comoAtor(s), txt(fd, "internacaoId"), dados as never);
    revalidatePath("/faturamento/aih");
    return { ok: "Dados da AIH salvos." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { path: PropertyKey[]; message: string }[] }).issues.map((i) => `${String(i.path[0])}: ${i.message}`).join("; ") };
    return { erro: e instanceof Error ? e.message : "Erro inesperado" };
  }
}
