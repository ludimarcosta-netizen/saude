"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { mensagemErroPublica } from "@/lib/domain/erro";
import { comoAtor, exigirSessao } from "@/server/auth";
import { anexarArquivo } from "@/server/anexo";
import { definirFoto, removerFoto } from "@/server/foto";
import { atualizarContato, atualizarDadosPessoais, bloquearCidadao, criarCidadao, definirNumeroProntuario, excluirCidadao, liberarCidadao, registrarAlergias } from "@/server/cidadao";
import { registrarVacina } from "@/server/vacinacao";

export interface Estado { erro?: string; ok?: string }

function mensagem(e: unknown): string {
  return mensagemErroPublica(e);
}

export async function cadastrar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  let id: string;
  try {
    id = (await criarCidadao(db, comoAtor(s), Object.fromEntries(fd) as never)).id;
  } catch (e) { return { erro: mensagem(e) }; }
  revalidatePath("/pacientes");
  redirect(`/pacientes/${id}`);
}

export async function vacinar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const r = await registrarVacina(db, comoAtor(s), Object.fromEntries(fd) as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    const apr = r.aprazamentoAutomatico ? ` Próxima dose ${r.aprazamentoAutomatico.dose ? `(${r.aprazamentoAutomatico.dose}) ` : ""}aprazada para ${r.aprazamentoAutomatico.data.split("-").reverse().join("/")}.` : "";
    return { ok: `Dose registrada. Envio à RNDS: ${r.envio}.${apr}${r.avisos.length ? ` ATENÇÃO: ${r.avisos.join("; ")}.` : ""}` };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function excluir(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  await excluirCidadao(db, comoAtor(s), String(fd.get("id")));
  revalidatePath("/pacientes");
  redirect("/pacientes");
}

export async function atender(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const ator = comoAtor(s);
  const { iniciarAtendimento, finalizarAtendimento } = await import("@/server/prontuario");
  try {
    const a = await iniciarAtendimento(db, ator, { ...Object.fromEntries(fd), encaminhamentosOdonto: fd.getAll("encaminhamentosOdonto"), vigilanciaBucal: fd.getAll("vigilanciaBucal") } as never);
    let aviso = "";
    if (fd.get("intent") === "finalizar") {
      await finalizarAtendimento(db, ator, a.id);
      // Mesma regra do faturamento, aplicada na hora: quem tem o dado corrige agora, não no fechamento do mês.
      if (a.procedimento) {
        const { pendenciaDaProducao } = await import("@/server/faturamento");
        const motivo = await pendenciaDaProducao(db, `ATEND:${a.id}:${a.procedimento}`);
        if (motivo) aviso = ` Atenção: este procedimento não será faturado (${motivo}).`;
      }
    }
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    revalidatePath("/integrada");
    revalidatePath("/agenda");
    return { ok: fd.get("intent") === "finalizar" ? `Atendimento finalizado.${aviso}` : "Rascunho salvo." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function receitar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { emitirReceita } = await import("@/server/receita");
  try {
    const itens = fd.getAll("medicamento").map((m, i) => ({ medicamento: String(m), concentracao: String(fd.getAll("concentracao")[i] ?? "") || undefined, posologia: String(fd.getAll("posologia")[i] ?? ""), viaAdministracao: String(fd.getAll("viaAdministracao")[i] ?? "") || undefined, frequenciaDuracao: String(fd.getAll("frequenciaDuracao")[i] ?? "") || undefined, quantidade: String(fd.getAll("quantidade")[i] ?? "") })).filter((i) => i.medicamento.trim());
    await emitirReceita(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId")), validadeDias: Number(fd.get("validadeDias") || 30), usoContinuo: fd.get("usoContinuo") === "on", tipo: String(fd.get("tipo") ?? ""), itens } as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Receita emitida." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function atestar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { emitirAtestado } = await import("@/server/atestado");
  try {
    await emitirAtestado(db, comoAtor(s), Object.fromEntries(fd) as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Atestado emitido. Use Imprimir na lista abaixo." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function problemar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarProblema } = await import("@/server/problema");
  try {
    await registrarProblema(db, comoAtor(s), Object.fromEntries(fd) as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Problema registrado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function situacaoProblema(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const { mudarSituacaoProblema } = await import("@/server/problema");
  await mudarSituacaoProblema(db, comoAtor(s), String(fd.get("id")), String(fd.get("situacao")));
  revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
}

export async function riscoBucal(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarRiscoBucal, CRITERIOS_BUCAL } = await import("@/server/risco-bucal");
  try {
    const criterios = Object.fromEntries(CRITERIOS_BUCAL.map(([k]) => [k, Number(fd.get(k) ?? 0)]));
    const r = await registrarRiscoBucal(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId")), criterios });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: `Risco ${r.risco.toLowerCase()} (${r.pontos} pontos).` };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function registrarConsumo(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarConsumoAlimentar } = await import("@/server/consumo-alimentar");
  try {
    const respostas: { pergunta: number; resposta?: number; multipla?: number[] }[] = [];
    for (const [k] of fd.entries()) {
      const m = /^p_(\d+)$/.exec(k);
      if (m) respostas.push({ pergunta: Number(m[1]), resposta: Number(fd.get(k)) });
    }
    const refeicoes = fd.getAll("m_1").map(Number);
    if (refeicoes.length) respostas.push({ pergunta: 1, multipla: refeicoes });
    await registrarConsumoAlimentar(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId") ?? ""), data: String(fd.get("data") ?? ""), respostas });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Marcadores de consumo alimentar registrados." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function laudarApac(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarLaudoApac } = await import("@/server/laudo-apac");
  try {
    const secundarios = [1, 2, 3, 4, 5].map((i) => ({ procedimento: String(fd.get(`sec${i}`) ?? "").trim(), quantidade: String(fd.get(`qtd${i}`) ?? "").trim() || "1" })).filter((x) => x.procedimento);
    await registrarLaudoApac(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId") ?? ""), procedimentoPrincipal: String(fd.get("principal") ?? "").trim(), quantidadePrincipal: String(fd.get("qtdPrincipal") ?? "").trim() || "1" as never,
      secundarios: secundarios as never, cidPrincipal: String(fd.get("cidPrincipal") ?? ""), cidSecundario: String(fd.get("cidSecundario") ?? ""), cidCausa: String(fd.get("cidCausa") ?? ""), observacao: String(fd.get("observacao") ?? "") });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Laudo de APAC emitido." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function planejar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarPlanoCuidados } = await import("@/server/cuidado");
  try {
    await registrarPlanoCuidados(db, comoAtor(s), Object.fromEntries(fd) as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Plano de cuidados registrado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function cuidadoAcao(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const c = await import("@/server/cuidado");
  const ator = comoAtor(s), acao = String(fd.get("acao")), id = String(fd.get("id"));
  if (acao === "ENCERRAR_PLANO") await c.encerrarPlanoCuidados(db, ator, id);
  else if (acao === "ENCERRAR_ACOMP") await c.encerrarAcompanhamento(db, ator, id);
  else if (acao === "INICIAR_PUERICULTURA") await c.iniciarAcompanhamento(db, ator, String(fd.get("cidadaoId")), "PUERICULTURA");
  revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
}

export async function triar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarTriagem } = await import("@/server/triagem");
  try {
    await registrarTriagem(db, comoAtor(s), { ...Object.fromEntries(fd), discriminadores: fd.getAll("discriminador").map(String) } as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    revalidatePath("/triagem");
    revalidatePath("/integrada");
    revalidatePath("/agenda");
    const destino = String(fd.get("profissionalDestinoId") ?? "").trim();
    return { ok: destino ? "Triagem registrada e paciente encaminhado ao profissional." : "Medidas registradas." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function planejarOdonto(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { criarPlanoOdonto } = await import("@/server/odonto");
  try {
    const col = (n: string) => fd.getAll(n).map(String);
    const itens = col("procedimento").map((procedimento, i) => ({ procedimento: procedimento.trim(), dente: col("dente")[i], face: col("face")[i], sextante: col("sextante")[i], dataPrevista: col("dataPrevista")[i] })).filter((i) => i.procedimento);
    await criarPlanoOdonto(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId")), itens } as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Plano de tratamento criado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function marcarDente(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarDenteOdonto } = await import("@/server/odonto");
  try {
    const on = (n: string) => fd.get(n) === "on";
    await registrarDenteOdonto(db, comoAtor(s), { planoId: String(fd.get("planoId")), dente: String(fd.get("dente")), ausente: on("ausente"), extraido: on("extraido"), extracaoPrevista: on("extracaoPrevista"), raioX: on("raioX"), sulcoPigmentado: on("sulcoPigmentado") });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Dente registrado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function concluirProcedimentoOdonto(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const { finalizarProcedimentoOdonto } = await import("@/server/odonto");
  await finalizarProcedimentoOdonto(db, comoAtor(s), String(fd.get("id")));
  revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
}

export async function visitar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarVisita } = await import("@/server/visita");
  try {
    await registrarVisita(db, comoAtor(s), { ...Object.fromEntries(fd), dataVisita: String(fd.get("dataVisita") || "") || undefined, motivos: fd.getAll("motivos") } as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Visita registrada." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function registrarEnf(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarEnfermagem } = await import("@/server/pronto-atendimento");
  try {
    await registrarEnfermagem(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId")), texto: String(fd.get("texto") ?? "") });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Registro salvo." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function medicar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { prescreverMedicacao } = await import("@/server/pronto-atendimento");
  try {
    await prescreverMedicacao(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId")), medicamento: String(fd.get("medicamento") ?? ""), posologia: String(fd.get("posologia") ?? ""), via: String(fd.get("via") ?? "") || undefined });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Medicação prescrita." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function darDose(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const { administrarDose } = await import("@/server/pronto-atendimento");
  await administrarDose(db, comoAtor(s), String(fd.get("id")));
  revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
  revalidatePath("/pronto-atendimento");
}

export async function suspender(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const { suspenderMedicacao } = await import("@/server/pronto-atendimento");
  await suspenderMedicacao(db, comoAtor(s), String(fd.get("id")));
  revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
  revalidatePath("/pronto-atendimento");
}

export async function observar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { colocarEmObservacao } = await import("@/server/pronto-atendimento");
  try {
    await colocarEmObservacao(db, comoAtor(s), String(fd.get("cidadaoId") ?? ""));
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    revalidatePath("/pronto-atendimento");
    revalidatePath("/agenda");
    return { ok: "Paciente colocado em observação P.A." };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

export async function salvarContato(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const id = String(fd.get("id"));
  try {
    await atualizarContato(db, comoAtor(s), id, Object.fromEntries(fd) as never);
    revalidatePath(`/pacientes/${id}`);
    return { ok: "Contato e endereço salvos." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function anexar(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const f = fd.get("arquivo");
    if (!(f instanceof File) || f.size === 0) throw new Error("Escolha um arquivo");
    const cidadaoId = String(fd.get("cidadaoId") ?? "");
    await anexarArquivo(db, comoAtor(s), { cidadaoId, nome: f.name, descricao: String(fd.get("descricao") ?? ""), restrito: fd.get("restrito") === "on", bytes: new Uint8Array(await f.arrayBuffer()) });
    revalidatePath(`/pacientes/${cidadaoId}`);
    return { ok: "Arquivo anexado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function registrarProcedimento(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const { registrarProcedimentoAvulso } = await import("@/server/prontuario");
  try {
    await registrarProcedimentoAvulso(db, comoAtor(s), Object.fromEntries(fd) as never);
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: "Procedimento registrado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function numeroProntuario(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  try {
    const r = await definirNumeroProntuario(db, comoAtor(s), { cidadaoId: String(fd.get("cidadaoId")), numero: String(fd.get("numero") ?? "") });
    revalidatePath(`/pacientes/${String(fd.get("cidadaoId"))}`);
    return { ok: `Prontuário nesta unidade: ${r.numero}.` };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function bloqueioCadastro(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const id = String(fd.get("cidadaoId"));
  try {
    if (fd.get("acao") === "liberar") { await liberarCidadao(db, comoAtor(s), id); revalidatePath(`/pacientes/${id}`); return { ok: "Cadastro liberado." }; }
    await bloquearCidadao(db, comoAtor(s), id, { tipo: String(fd.get("tipo") ?? ""), observacao: String(fd.get("observacao") ?? "") });
    revalidatePath(`/pacientes/${id}`);
    return { ok: "Cadastro bloqueado." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function alergias(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const id = String(fd.get("cidadaoId"));
  try {
    await registrarAlergias(db, comoAtor(s), id, { medicamentos: String(fd.get("medicamentos") ?? ""), alimentos: String(fd.get("alimentos") ?? ""), outros: String(fd.get("outros") ?? "") });
    revalidatePath(`/pacientes/${id}`);
    return { ok: "Alergias registradas." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function dadosPessoais(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const id = String(fd.get("id"));
  try { await atualizarDadosPessoais(db, comoAtor(s), id, Object.fromEntries(fd) as never); revalidatePath(`/pacientes/${id}`); return { ok: "Dados salvos." }; }
  catch (e) { return { erro: mensagem(e) }; }
}

export async function foto(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const id = String(fd.get("cidadaoId"));
  try {
    if (fd.get("acao") === "remover") { await removerFoto(db, comoAtor(s), id); revalidatePath(`/pacientes/${id}`); return { ok: "Foto removida." }; }
    const f = fd.get("arquivo");
    if (!(f instanceof File) || f.size === 0) throw new Error("Escolha uma foto");
    await definirFoto(db, comoAtor(s), id, { nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    revalidatePath(`/pacientes/${id}`);
    return { ok: "Foto salva." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function pedirExamePaciente(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const cidadaoId = String(fd.get("cidadaoId") ?? "");
  const opc = (k: string) => String(fd.get(k) ?? "").trim() || undefined;
  try {
    const { solicitarExame } = await import("@/server/laboratorio");
    const e = await solicitarExame(db, comoAtor(s), {
      cidadaoId,
      procedimento: String(fd.get("procedimento") ?? ""),
      criticidade: String(fd.get("criticidade") ?? "NORMAL"),
      tipo: (opc("tipo") as "LABORATORIAL" | "IMAGEM" | undefined) ?? "LABORATORIAL",
      dataPrevista: opc("dataPrevista"),
      horaPrevista: opc("horaPrevista"),
      prestadorDestino: opc("prestadorDestino"),
    });
    revalidatePath(`/pacientes/${cidadaoId}`);
    revalidatePath("/laboratorio");
    return { ok: `Exame solicitado: ${e.nomeExame}.` };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function avaliarExamePaciente(fd: FormData): Promise<void> {
  const s = await exigirSessao();
  const cidadaoId = String(fd.get("cidadaoId") ?? "");
  const { marcarExameAvaliado } = await import("@/server/laboratorio");
  await marcarExameAvaliado(db, comoAtor(s), String(fd.get("id") ?? ""));
  revalidatePath(`/pacientes/${cidadaoId}`);
}

export async function encaminharPaciente(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const cidadaoId = String(fd.get("cidadaoId") ?? "");
  const opc = (k: string) => String(fd.get(k) ?? "").trim() || undefined;
  try {
    const { solicitar } = await import("@/server/regulacao");
    const e = await solicitar(db, comoAtor(s), {
      cidadaoId,
      especialidade: String(fd.get("especialidade") ?? ""),
      procedimento: opc("procedimento"),
      cid10: String(fd.get("cid10") ?? ""),
      risco: String(fd.get("risco") ?? "VERDE") as never,
      justificativa: String(fd.get("justificativa") ?? ""),
    });
    revalidatePath(`/pacientes/${cidadaoId}`);
    revalidatePath("/regulacao");
    return { ok: `Encaminhamento registrado para ${e.especialidade}.` };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function orientarPaciente(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const cidadaoId = String(fd.get("cidadaoId") ?? "");
  try {
    const { registrarOrientacao } = await import("@/server/orientacao");
    await registrarOrientacao(db, comoAtor(s), {
      cidadaoId,
      texto: String(fd.get("texto") ?? ""),
    });
    revalidatePath(`/pacientes/${cidadaoId}`);
    return { ok: "Folha de orientações registrada." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function evoluirProblemaPaciente(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const cidadaoId = String(fd.get("cidadaoId") ?? "");
  try {
    const { evoluirProblema } = await import("@/server/problema");
    await evoluirProblema(db, comoAtor(s), String(fd.get("problemaId") ?? ""), String(fd.get("texto") ?? ""));
    revalidatePath(`/pacientes/${cidadaoId}`);
    return { ok: "Evolução adicionada ao problema." };
  } catch (e) { return { erro: mensagem(e) }; }
}

export async function registrarAnamneseOdontoPaciente(_: Estado, fd: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const cidadaoId = String(fd.get("cidadaoId") ?? "");
  try {
    const { registrarAnamneseOdonto } = await import("@/server/odonto");
    await registrarAnamneseOdonto(db, comoAtor(s), {
      ...Object.fromEntries(fd),
      cidadaoId,
      sangramentoGengival: fd.get("sangramentoGengival") === "on",
      sensibilidade: fd.get("sensibilidade") === "on",
    } as never);
    revalidatePath(`/pacientes/${cidadaoId}`);
    return { ok: "Anamnese odontológica registrada." };
  } catch (e) { return { erro: mensagem(e) }; }
}
