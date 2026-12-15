"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { buscarCidadaos } from "@/server/cidadao";
import { cancelarExame, entregarResultado, lancarResultado, lancarResultadoEstruturado, registrarColeta, solicitarExame } from "@/server/laboratorio";
import type { Estado } from "../pacientes/actions";

function msg(e: unknown): string {
  return mensagemErroPublica(e);
}
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const opc = (fd: FormData, k: string) => txt(fd, k).trim() || undefined;

export async function pedirExame(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const achados = await buscarCidadaos(db, comoAtor(s), txt(fd, "busca"));
    if (achados.length !== 1) return { erro: achados.length === 0 ? "Paciente não encontrado." : "Mais de um paciente: informe CNS ou CPF." };
    const e = await solicitarExame(db, comoAtor(s), {
      cidadaoId: achados[0].id,
      procedimento: txt(fd, "procedimento"),
      criticidade: txt(fd, "criticidade"),
      tipo: opc(fd, "tipo") as "LABORATORIAL" | "IMAGEM" | undefined,
      dataPrevista: opc(fd, "dataPrevista"),
      horaPrevista: opc(fd, "horaPrevista"),
      prestadorDestino: opc(fd, "prestadorDestino"),
    });
    revalidatePath("/laboratorio");
    revalidatePath(`/pacientes/${achados[0].id}`);
    return { ok: `Pedido registrado: ${e.nomeExame} para ${achados[0].nome}.` };
  } catch (e) { return { erro: msg(e) }; }
}
export async function coletar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await registrarColeta(db, comoAtor(s), txt(fd, "id"), txt(fd, "material")); revalidatePath("/laboratorio"); return { ok: "Coleta registrada." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function resultado(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const e = await lancarResultado(db, comoAtor(s), txt(fd, "id"), {
      resultado: opc(fd, "resultado"),
      unidade: opc(fd, "unidade"),
      referencia: opc(fd, "referencia"),
      metodo: opc(fd, "metodo"),
      laudoTexto: opc(fd, "laudoTexto"),
    });
    revalidatePath("/laboratorio");
    revalidatePath(`/pacientes/${e.cidadaoId}`);
    return { ok: "Resultado lançado." };
  }
  catch (e) { return { erro: msg(e) }; }
}
export async function cancelar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await cancelarExame(db, comoAtor(s), txt(fd, "id"), txt(fd, "motivo")); revalidatePath("/laboratorio"); return { ok: "Exame cancelado." }; }
  catch (e) { return { erro: msg(e) }; }
}
export async function entregar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try { await entregarResultado(db, comoAtor(s), txt(fd, "id")); revalidatePath("/laboratorio"); return { ok: "Entrega registrada." }; }
  catch (e) { return { erro: msg(e) }; }
}

/** Resultado por parâmetro: os campos do formulário são `v_<ordem>`; o servidor copia campo, unidade e referência do modelo. */
export async function resultadoEstruturado(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const linhas = [...fd.entries()].filter(([k]) => /^v_\d+$/.test(k)).map(([k, v]) => ({ ordem: Number(k.slice(2)), valor: String(v) }));
    await lancarResultadoEstruturado(db, comoAtor(s), String(fd.get("id") ?? ""), { linhas, metodo: String(fd.get("metodo") ?? "") });
    revalidatePath("/laboratorio");
    return { ok: "Resultado lançado." };
  } catch (e) { return { erro: msg(e) }; }
}
