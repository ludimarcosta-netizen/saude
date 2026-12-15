"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { anexarFotoVisita, cadastrarEstabelecimentoVisa, cancelarVisita, concluirVisita, registrarVisita } from "@/server/vigilancia-sanitaria";
import type { Estado } from "../../pacientes/actions";

function msg(e: unknown): string {
  return mensagemErroPublica(e);
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const lista = (fd: FormData, k: string) => fd.getAll(k).map(String).filter(Boolean);

export async function novoEstabelecimento(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const cnaes = txt(fd, "cnaes").split(/[\s,;]+/).map((c) => c.replace(/\D/g, "")).filter(Boolean);
    const e = await cadastrarEstabelecimentoVisa(db, comoAtor(s), {
      tipoPessoa: txt(fd, "tipoPessoa") as never, nome: txt(fd, "nome"), documento: txt(fd, "documento"), nomeFantasia: txt(fd, "nomeFantasia"), proprietario: txt(fd, "proprietario"),
      alvara: txt(fd, "alvara"), inscricaoMunicipal: txt(fd, "inscricaoMunicipal"), areaM2: txt(fd, "areaM2") as never, cnaes, contato: txt(fd, "contato"), email: txt(fd, "email"),
      telefone1: txt(fd, "telefone1"), cep: txt(fd, "cep").replace(/\D/g, ""), logradouro: txt(fd, "logradouro"), numero: txt(fd, "numero"), bairro: txt(fd, "bairro"),
    });
    revalidatePath("/vigilancia/sanitaria");
    return { ok: `Estabelecimento cadastrado: ${e.nome}` };
  } catch (e) { return { erro: msg(e) }; }
}

export async function novaVisita(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await registrarVisita(db, comoAtor(s), {
      estabelecimentoVisaId: txt(fd, "estabelecimentoVisaId"), data: txt(fd, "data"), hora: txt(fd, "hora"), situacao: (txt(fd, "situacao") || "REALIZADA") as never,
      processo: txt(fd, "processo"), observacao: txt(fd, "observacao"), agentes: lista(fd, "agentes"), itens: lista(fd, "procedimentos").map((procedimento) => ({ procedimento })),
    });
    revalidatePath("/vigilancia/sanitaria");
    return { ok: "Visita registrada." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function concluir(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    await concluirVisita(db, comoAtor(s), txt(fd, "id"), { itens: lista(fd, "procedimentos").map((procedimento) => ({ procedimento })) });
    revalidatePath("/vigilancia/sanitaria");
    return { ok: "Visita concluída." };
  } catch (e) { return { erro: msg(e) }; }
}

export async function cancelar(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await cancelarVisita(db, comoAtor(s), String(fd.get("id") ?? ""));
  revalidatePath("/vigilancia/sanitaria");
}

export async function subirFotoVisita(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const f = fd.get("arquivo");
    if (!(f instanceof File) || f.size === 0) throw new Error("Escolha uma foto JPG ou PNG");
    await anexarFotoVisita(db, comoAtor(s), {
      visitaId: String(fd.get("visitaId") ?? ""),
      nome: f.name,
      descricao: txt(fd, "descricao") || undefined,
      bytes: new Uint8Array(await f.arrayBuffer()),
    });
    revalidatePath("/vigilancia/sanitaria");
    return { ok: "Foto anexada à visita." };
  } catch (e) { return { erro: msg(e) }; }
}
