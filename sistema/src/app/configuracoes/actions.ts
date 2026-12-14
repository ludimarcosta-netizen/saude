"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { salvarConfigMunicipio } from "@/server/municipio";
import { exigir } from "@/server/rbac";

export type EstadoMunicipio = { erro?: string; ok?: string };

const g = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function atualizarMunicipio(_prev: EstadoMunicipio, f: FormData): Promise<EstadoMunicipio> {
  try {
    const s = await exigirSessao();
    exigir(s.perfil, "usuario:gerir");
    await salvarConfigMunicipio(db, comoAtor(s), {
      nome: g(f, "nome"),
      uf: g(f, "uf"),
      ibge: g(f, "ibge"),
      cnpj: g(f, "cnpj"),
      orgaoSaude: g(f, "orgaoSaude"),
      siglaOrgao: g(f, "siglaOrgao"),
      fusoHorario: g(f, "fusoHorario"),
      telefone: g(f, "telefone"),
      endereco: g(f, "endereco"),
    });
    revalidatePath("/", "layout");
    revalidatePath("/configuracoes");
    return { ok: "Configurações do município salvas." };
  } catch (e) {
    return { erro: mensagemErroPublica(e) };
  }
}
