import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

function cnsValido(b13: string) {
  for (let v = 0; v < 10; v++) {
    const b = b13 + v;
    const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d;
  }
  throw new Error("CNS inválido");
}

const dias = (n: number) => new Date(Date.now() - 3 * 3600000 + n * 86400000).toISOString().slice(0, 10);
const MIN_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

describe("rotinas operacionais SIGSS (presença, P.A., dispensação, imagem, orientações, odonto, grade e VISA fotos)", () => {
  let db: typeof import("@/db/client")["db"];
  let pacId = "";
  let outroProfId = "";

  beforeAll(async () => {
    ({ db } = await import("@/db/client"));
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id;
    ator.estabelecimentoId = a.estabelecimentoId;

    const pac = await cid.criarCidadao(db, ator, {
      nome: `Paciente Rotina ${suf}`,
      nascimento: "1985-04-10",
      sexo: "F",
      cns: cnsValido(`89806${suf.slice(0, 2)}${suf}`),
    } as never);
    pacId = pac.id;

    // Profissional secundário (perfil RECEPCAO migrado com CBO médico) para testar presença CNES + filtro CBO
    const [prof] = await db.insert(schema.usuario).values({
      nome: `Dr. Presenca ${suf}`,
      login: `pres_${suf}`,
      senhaHash: "x",
      cbo: "225125",
      ativo: true,
    }).returning();
    outroProfId = prof.id;
    await db.insert(schema.acesso).values({
      usuarioId: outroProfId,
      estabelecimentoId: ator.estabelecimentoId,
      perfil: "RECEPCAO",
    });
  });

  afterAll(async () => {
    await (await import("@/db/client")).pool.end();
  });

  it("presença ativa no CNES e consultório ordena profissional ativo primeiro na triagem", async () => {
    const presenca = await import("@/server/presenca");
    const triagem = await import("@/server/triagem");

    await presenca.iniciarPresenca(db, {
      usuarioId: outroProfId,
      estabelecimentoId: ator.estabelecimentoId,
      local: "Consultório Teste 1",
    });
    expect(await presenca.localAtivoDoUsuario(db, outroProfId, ator.estabelecimentoId)).toBe("Consultório Teste 1");

    const profAtor = { usuarioId: outroProfId, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" as const };
    await presenca.definirLocalPresenca(db, profAtor, "Sala 09");
    expect(await presenca.localAtivoDoUsuario(db, outroProfId, ator.estabelecimentoId)).toBe("Sala 09");

    const lista = await triagem.profissionaisDestinoDaUnidade(db, ator);
    const encontrado = lista.find((p) => p.id === outroProfId);
    expect(encontrado).toBeDefined();
    expect(encontrado?.emAtendimento).toBe(true);
    expect(encontrado?.localAtendimento).toBe("Sala 09");

    await presenca.encerrarPresenca(db, outroProfId);
    const aposSaida = (await triagem.profissionaisDestinoDaUnidade(db, ator)).find((p) => p.id === outroProfId);
    expect(aposSaida?.emAtendimento).toBe(false);
  });

  it("Sala de Medicação / P.A.: coloca em observação, chama para sala de medicação e dá alta", async () => {
    const pa = await import("@/server/pronto-atendimento");
    const obs = await pa.colocarEmObservacao(db, ator, pacId);
    expect(obs.emObservacao).toBe(true);

    const med = await pa.prescreverMedicacao(db, ator, {
      cidadaoId: pacId,
      medicamento: `Dipirona ${suf}`,
      posologia: "1 ampola EV agora",
      via: "EV",
    });
    expect(med.id).toBeTruthy();

    const hoje = dias(0);
    const fila = await pa.filaProntoAtendimento(db, ator, hoje);
    const item = fila.find((x) => x.cidadaoId === pacId);
    expect(item).toBeDefined();
    expect(item?.emObservacao).toBe(true);
    expect(item?.medicacoes.some((m) => m.id === med.id)).toBe(true);

    const chamada = await pa.chamarParaMedicacao(db, ator, pacId, "Sala de Medicação 1");
    expect(chamada.local).toBe("Sala de Medicação 1");

    const alta = await pa.darAltaObservacao(db, ator, obs.id);
    expect(alta.emObservacao).toBe(false);
    expect(alta.altaObservacaoEm).not.toBeNull();
  });

  it("farmácia vincula dispensação à receita e sinaliza próxima retirada antecipada", async () => {
    const est = await import("@/server/estoque");
    const rec = await import("@/server/receita");

    const prod = await est.criarProduto(db, ator, { nome: `Losartana 50mg ${suf}`, unidade: "CP" });
    await est.registrarEntrada(db, ator, { produtoId: prod.id, lote: `L${suf}`, validade: dias(180), quantidade: 40 });

    const r = await rec.emitirReceita(db, ator, {
      cidadaoId: pacId,
      validadeDias: 30,
      itens: [{
        medicamento: prod.nome,
        produtoId: prod.id,
        posologia: "1 cp VO 12/12h",
        quantidade: 20,
      }],
    });

    const antes = await est.receitasParaDispensacao(db, ator, pacId);
    const recItem = antes.find((x) => x.receitaId === r.id);
    expect(recItem).toBeDefined();
    expect(recItem?.itens[0].restante).toBe(20);
    expect(recItem?.itens[0].retiradaAntecipada).toBe(false);

    await est.dispensar(db, ator, {
      produtoId: prod.id,
      cidadaoId: pacId,
      quantidade: 10,
      receitaId: r.id,
      duracaoDias: 15,
    });

    const depois = await est.receitasParaDispensacao(db, ator, pacId);
    const itemDepois = depois.find((x) => x.receitaId === r.id)!.itens[0];
    expect(itemDepois.dispensadoNaReceita).toBe(10);
    expect(itemDepois.restante).toBe(10);
    expect(itemDepois.retiradaAntecipada).toBe(true);
    expect(itemDepois.proximaRetiradaEm).toBe(dias(15));
  });

  it("exames de imagem, laudo direto, avaliação médica e encaminhamento no prontuário", async () => {
    const lab = await import("@/server/laboratorio");
    const reg = await import("@/server/regulacao");

    await expect(lab.solicitarExame(db, ator, {
      cidadaoId: pacId,
      procedimento: "0202010015",
      tipo: "IMAGEM",
    })).rejects.toThrow(/grupo 02/);

    const img = await lab.solicitarExame(db, ator, {
      cidadaoId: pacId,
      procedimento: "0204030196",
      tipo: "IMAGEM",
      prestadorDestino: "Clínica Radiológica Central",
      dataPrevista: dias(3),
      horaPrevista: "10:30",
    });
    expect(img.tipo).toBe("IMAGEM");

    // Exame de imagem pode receber laudo diretamente de SOLICITADO (sem coleta prévia)
    const liberado = await lab.lancarResultado(db, ator, img.id, {
      laudoTexto: "Radiografia de tórax sem alterações pleuropulmonares agudas.",
      metodo: "Radiografia digital",
    });
    expect(liberado.status).toBe("RESULTADO");
    expect(liberado.laudoTexto).toContain("sem alterações");

    const medicoAtor = { usuarioId: outroProfId, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" as const };
    const avaliado = await lab.marcarExameAvaliado(db, medicoAtor, img.id);
    expect(avaliado.avaliadoPorId).toBe(outroProfId);
    expect(avaliado.avaliadoEm).not.toBeNull();

    const listaEx = await lab.examesDoCidadao(db, medicoAtor, pacId);
    expect(listaEx.some((x) => x.e.id === img.id && x.avaliadoPor === `Dr. Presenca ${suf}`)).toBe(true);

    const enc = await reg.solicitar(db, medicoAtor, {
      cidadaoId: pacId,
      especialidade: `Ortopedia ${suf}`,
      cid10: "M545",
      risco: "VERDE",
      justificativa: "Lombalgia crônica refratária com exame radiológico avaliado.",
    });
    const listaEnc = await reg.encaminhamentosDoCidadao(db, medicoAtor, pacId);
    expect(listaEnc.some((x) => x.e.id === enc.id)).toBe(true);
  });

  it("orientações médicas, evolução de problema, anamnese odonto, agenda odonto + grade semanal e fotos VISA", async () => {
    const orient = await import("@/server/orientacao");
    const prob = await import("@/server/problema");
    const odonto = await import("@/server/odonto");
    const agenda = await import("@/server/agenda");
    const visa = await import("@/server/vigilancia-sanitaria");

    // Orientações ao paciente
    const o = await orient.registrarOrientacao(db, ator, {
      cidadaoId: pacId,
      texto: "Manter hidratação vigorosa e retornar em caso de febre persistente.",
    });
    const imp = await orient.orientacaoParaImpressao(db, ator, o.id);
    expect(imp.o.texto).toContain("hidratação");
    expect((await orient.orientacoesDoCidadao(db, ator, pacId)).some((x) => x.o.id === o.id)).toBe(true);

    // Evolução longitudinal de problema
    const pr = await prob.registrarProblema(db, ator, { cidadaoId: pacId, descricao: `Hipertensão ${suf}`, cid10: "I10" });
    await prob.evoluirProblema(db, ator, pr.id, "PA 120x80 mmHg, boa adesão ao tratamento.");
    const probs = await prob.problemasDoCidadao(db, ator, pacId);
    const prAchado = probs.find((x) => x.id === pr.id);
    expect(prAchado?.evolucoes.length).toBe(1);
    expect(prAchado?.evolucoes[0].texto).toContain("120x80");

    // Anamnese odontológica
    const anam = await odonto.registrarAnamneseOdonto(db, ator, {
      cidadaoId: pacId,
      queixaPrincipal: "Sensibilidade ao frio no molar inferior",
      sangramentoGengival: true,
      sensibilidade: true,
    });
    const listaOdonto = await odonto.anamnesesOdontoDoCidadao(db, ator, pacId);
    expect(listaOdonto.some((x) => x.a.id === anam.id && x.a.sangramentoGengival)).toBe(true);

    // Agenda odontológica + grade semanal recorrente
    const diaAlvo = dias(5);
    const dow = new Date(`${diaAlvo}T12:00:00Z`).getUTCDay();
    const grade = await agenda.criarGradeSemanal(db, ator, {
      profissionalId: outroProfId,
      diaSemana: dow,
      horaInicio: "14:00",
      horaFim: "15:00",
      duracaoMin: 30,
      odonto: true,
      especializada: false,
    });
    const gen = await agenda.gerarHorariosDaGrade(db, ator, { de: diaAlvo, ate: diaAlvo, profissionalId: outroProfId });
    expect(gen.criados).toBeGreaterThanOrEqual(2);

    const soOdonto = await agenda.listarDia(db, ator, diaAlvo, outroProfId, { odonto: true });
    expect(soOdonto.length).toBeGreaterThanOrEqual(2);
    expect(soOdonto.every((s) => s.h.odonto)).toBe(true);

    const soMedica = await agenda.listarDia(db, ator, diaAlvo, outroProfId, { odonto: false });
    expect(soMedica.length).toBe(0);

    const desat = await agenda.desativarGradeSemanal(db, ator, grade.id);
    expect(desat.ativa).toBe(false);

    // Fotos em visitas da Vigilância Sanitária
    const estabVisa = await visa.cadastrarEstabelecimentoVisa(db, ator, {
      tipoPessoa: "J",
      nome: `Padaria Fiscalizada ${suf}`,
    });
    const vis = await visa.registrarVisita(db, ator, {
      estabelecimentoVisaId: estabVisa.id,
      data: dias(1),
      situacao: "AGENDADA",
    });

    await expect(visa.anexarFotoVisita(db, ator, {
      visitaId: vis.id,
      nome: "laudo.pdf",
      bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
    })).rejects.toThrow(/JPG ou PNG/);

    const foto = await visa.anexarFotoVisita(db, ator, {
      visitaId: vis.id,
      nome: "fachada.png",
      descricao: "Frente do estabelecimento",
      bytes: MIN_PNG,
    });
    const lida = await visa.lerFotoVisita(db, ator, foto.id);
    expect(lida.mime).toBe("image/png");
    expect(lida.bytes.byteLength).toBe(MIN_PNG.byteLength);

    const visitasLista = await visa.listarVisitas(db, ator, { de: dias(-1), ate: dias(2) });
    const visAchada = visitasLista.find((x) => x.v.id === vis.id);
    expect(visAchada?.fotos.some((f) => f.id === foto.id)).toBe(true);
  });
});
