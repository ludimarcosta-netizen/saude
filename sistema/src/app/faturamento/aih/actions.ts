"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { cadastrarFaixaAih, definirProcedimentosSecundarios, salvarDadosAih } from "@/server/aih";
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
    // "0301060061:2, 0214010015" (código[:quantidade]); vazio mantém os atuais só se o campo não vier no formulário
    if (fd.has("secundarios")) {
      const lista = txt(fd, "secundarios").split(/[\s,;]+/).filter(Boolean).map((x) => { const [p, q] = x.split(":"); return { procedimento: p, quantidade: Number(q ?? 1) }; });
      await definirProcedimentosSecundarios(db, comoAtor(s), txt(fd, "internacaoId"), lista);
    }
    revalidatePath("/faturamento/aih");
    return { ok: "Dados da AIH salvos." };
  } catch (e) {
    if (e && typeof e === "object" && "issues" in e) return { erro: (e as { issues: { path: PropertyKey[]; message: string }[] }).issues.map((i) => `${String(i.path[0])}: ${i.message}`).join("; ") };
    return { erro: mensagemErroPublica(e) };
  }
}

export async function salvarFaixa(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await cadastrarFaixaAih(db, comoAtor(s), { prefixo: txt(fd, "prefixo").trim(), seqInicio: Number(txt(fd, "seqInicio")), seqFim: Number(txt(fd, "seqFim")) });
  revalidatePath("/faturamento/aih");
}
