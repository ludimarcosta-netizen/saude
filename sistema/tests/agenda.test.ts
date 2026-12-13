import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const longe = new Date(Date.now() + (1000 + Math.floor(Math.random() * 20000)) * 86400000).toISOString().slice(0, 10);
let profId = "";
const longe2 = new Date(Date.parse(longe) + 86400000).toISOString().slice(0, 10);

describe("agenda (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema"); ag: typeof import("@/server/agenda"); cid: typeof import("@/server/cidadao") };
  let c1 = "", c2 = "", c3 = "", c4 = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, schema, ag: await import("@/server/agenda"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    // profissional novo por rodada: isola os horários de execuções anteriores
    [{ id: profId }] = await db.insert(schema.usuario).values({ login: `prof-${suf}-${Math.floor(Math.random() * 1e6)}`, nome: `Prof Teste ${suf}`, senhaHash: "x" }).returning({ id: schema.usuario.id });
    c1 = (await m.cid.criarCidadao(db, ator, { nome: `Agenda Um ${suf}`, nascimento: "1980-01-01", sexo: "M", cns: cns("89801" + "11" + suf) })).id;
    c2 = (await m.cid.criarCidadao(db, ator, { nome: `Agenda Dois ${suf}`, nascimento: "1981-01-01", sexo: "F", cns: cns("89802" + "22" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("gera horários e é idempotente", async () => {
    const e = { profissionalId: profId, dia: longe, horaInicio: "08:00", horaFim: "09:00", duracaoMin: 20 };
    expect(await m.ag.gerarHorarios(m.db, ator, e)).toBe(3);
    expect(await m.ag.gerarHorarios(m.db, ator, e)).toBe(0);
  });
  it("horário gerado como atendimento especializado guarda o marcador (o padrão é não especializado)", async () => {
    const dia = new Date(Date.parse(`${longe}T12:00:00Z`) + 86400000 * 3).toISOString().slice(0, 10);
    expect(await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia, horaInicio: "08:00", horaFim: "08:40", duracaoMin: 20, especializada: "on" } as never)).toBe(2);
    expect(await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia, horaInicio: "09:00", horaFim: "09:20", duracaoMin: 20 })).toBe(1);
    const h = (await m.ag.listarDia(m.db, ator, dia)).filter((x) => x.h.profissionalId === profId).map((x) => [x.h.inicio.toISOString().slice(11, 16), x.h.especializada]);
    expect(h).toEqual([["11:00", true], ["11:20", true], ["12:00", false]]);
  });
  it("ficha e número da consulta: ficha é a ordem na agenda do profissional no dia (cancelado não conta); número é único e crescente; busca o dia pelo número", async () => {
    const dia = new Date(Date.parse(`${longe}T12:00:00Z`) + 86400000 * 5).toISOString().slice(0, 10);
    await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia, horaInicio: "08:00", horaFim: "09:00", duracaoMin: 20 });
    const hs = (await m.ag.listarDia(m.db, ator, dia)).filter((x) => x.h.profissionalId === profId).map((x) => x.h.id);
    const a1 = await m.ag.agendar(m.db, ator, { horarioId: hs[0], cidadaoId: c1 });
    const a2 = await m.ag.agendar(m.db, ator, { horarioId: hs[1], cidadaoId: c2 });
    expect([a1.ficha, a2.ficha]).toEqual([1, 2]);
    expect(a2.numero).toBeGreaterThan(a1.numero);
    await m.ag.cancelarAgendamento(m.db, ator, a1.id, "teste");
    const a3 = await m.ag.agendar(m.db, ator, { horarioId: hs[2], cidadaoId: c1 });
    expect(a3.ficha).toBe(2); // o cancelado não conta: sobram 1 ativo + este
    expect(await m.ag.diaDoAgendamentoPorNumero(m.db, ator, a3.numero)).toBe(dia);
    expect(await m.ag.diaDoAgendamentoPorNumero(m.db, ator, 999999999999)).toBeNull();
    await expect(m.ag.diaDoAgendamentoPorNumero(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, a3.numero)).rejects.toThrow(/negado/);
    await m.ag.cancelarAgendamento(m.db, ator, a2.id, "limpeza"); await m.ag.cancelarAgendamento(m.db, ator, a3.id, "limpeza");
  });
  it("bloqueia horários livres com motivo (um profissional ou a unidade), não bloqueia os ocupados, recusa agendar e transferir para bloqueado, e libera", async () => {
    const dia = new Date(Date.parse(`${longe}T12:00:00Z`) + 86400000 * 7).toISOString().slice(0, 10);
    await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia, horaInicio: "08:00", horaFim: "09:00", duracaoMin: 20 });
    const hs = () => m.ag.listarDia(m.db, ator, dia).then((l) => l.filter((x) => x.h.profissionalId === profId));
    const [h1, h2, h3] = (await hs()).map((x) => x.h.id);
    const ocupante = await m.ag.agendar(m.db, ator, { horarioId: h1, cidadaoId: c1 });
    await expect(m.ag.bloquearHorarios(m.db, ator, { dia, profissionalId: profId, motivo: "x" })).rejects.toThrow(/motivo do bloqueio/);
    await expect(m.ag.bloquearHorarios(m.db, ator, { dia, profissionalId: profId, horaInicio: "10:00", horaFim: "09:00", motivo: "Reunião" })).rejects.toThrow(/Hora final/);
    await expect(m.ag.bloquearHorarios(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, { dia, profissionalId: profId, motivo: "Reunião" })).rejects.toThrow(/negado/);
    const r = await m.ag.bloquearHorarios(m.db, ator, { dia, profissionalId: profId, motivo: "Reunião de equipe" });
    expect(r).toEqual({ bloqueados: 2, ocupados: 1 }); // o horário com paciente marcado não é bloqueado
    const depois = await hs();
    expect(depois.map((x) => [x.h.bloqueado, x.h.motivoBloqueio])).toEqual([[false, null], [true, "Reunião de equipe"], [true, "Reunião de equipe"]]);
    await expect(m.ag.agendar(m.db, ator, { horarioId: h2, cidadaoId: c2 })).rejects.toThrow(/Horário bloqueado: Reunião de equipe/);
    await expect(m.ag.transferirAgendamento(m.db, ator, ocupante.id, h3)).rejects.toThrow(/Horário bloqueado/);
    expect((await m.ag.bloquearHorarios(m.db, ator, { dia, profissionalId: profId, motivo: "Reunião de equipe" })).bloqueados).toBe(0); // idempotente
    const v = await m.ag.vagasIntegradas(m.db, ator, { de: dia, ate: dia } as never);
    const meu = v.find((x) => x.profissionalId === profId)!;
    expect([meu.total, meu.ocupadas]).toEqual([1, 1]); // bloqueados saem da conta de vagas
    expect(await m.ag.liberarHorarios(m.db, ator, { dia, profissionalId: profId })).toEqual({ liberados: 2 });
    const a2 = await m.ag.agendar(m.db, ator, { horarioId: h2, cidadaoId: c2 }); // liberado: agenda
    expect(a2.horarioId).toBe(h2);
    // faixa e unidade inteira
    const r2 = await m.ag.bloquearHorarios(m.db, ator, { dia, horaInicio: "08:40", horaFim: "09:00", motivo: "Feriado" });
    expect(r2.bloqueados).toBeGreaterThanOrEqual(1);
    expect((await hs()).find((x) => x.h.id === h3)!.h.motivoBloqueio).toBe("Feriado");
    await m.ag.liberarHorarios(m.db, ator, { dia });
    await m.ag.cancelarAgendamento(m.db, ator, ocupante.id, "limpeza"); await m.ag.cancelarAgendamento(m.db, ator, a2.id, "limpeza");
  });
  it("agendamento entre unidades registra a origem; só consulta; cotas de origem e destino avisam ou bloqueiam e mostram consumo e saldo", async () => {
    const sc = await import("@/db/schema");
    const [orig] = await m.db.insert(sc.estabelecimento).values({ cnes: `8${suf}`.slice(0, 7), nome: `Origem Cota ${suf}`, tipo: "UBS" }).returning();
    const deOrigem = { ...ator, estabelecimentoId: orig.id };
    const dia = new Date(Date.parse(`${longe}T12:00:00Z`) + 86400000 * 9).toISOString().slice(0, 10);
    await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia, horaInicio: "08:00", horaFim: "09:00", duracaoMin: 20 });
    await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia, horaInicio: "10:00", horaFim: "10:20", duracaoMin: 20, atividade: "PROCEDIMENTO" });
    const lista = (await m.ag.listarDia(m.db, ator, dia)).filter((x) => x.h.profissionalId === profId);
    const livres = await m.ag.horariosLivres(m.db, deOrigem, { estabelecimentoId: ator.estabelecimentoId, profissionalId: profId, dia });
    expect(livres).toHaveLength(3); // só consulta, livre (o de procedimento fica de fora)
    const [h1, h2, h3] = livres.map((x) => x.id), proc = lista.find((x) => x.h.atividade === "PROCEDIMENTO")!.h.id;

    await expect(m.ag.agendar(m.db, deOrigem, { horarioId: proc, cidadaoId: c1 })).rejects.toThrow(/Entre unidades só se marca consulta/);
    const a1 = await m.ag.agendar(m.db, deOrigem, { horarioId: h1, cidadaoId: c1 });
    expect(a1.origemEstabelecimentoId).toBe(orig.id);
    expect(a1.avisos).toEqual([]); // sem cota: livre
    const propria = await m.ag.agendar(m.db, ator, { horarioId: h2, cidadaoId: c2 });
    expect(propria.origemEstabelecimentoId).toBe(ator.estabelecimentoId); // na própria unidade a origem é ela mesma

    // cota: 1 consulta da origem no destino/profissional/período (sem bloquear): o consumo já conta o a1
    await expect(m.ag.criarCota(m.db, ator, { destinoId: ator.estabelecimentoId, inicio: dia, fim: dia, quantidade: 0 } as never)).rejects.toThrow(/ao menos 1/);
    await expect(m.ag.criarCota(m.db, ator, { destinoId: ator.estabelecimentoId, inicio: dia, fim: "2000-01-01", quantidade: 5 } as never)).rejects.toThrow(/anterior ao início/);
    await expect(m.ag.criarCota(m.db, ator, { destinoId: "00000000-0000-4000-8000-000000000000", inicio: dia, fim: dia, quantidade: 5 } as never)).rejects.toThrow(/destino inexistente/);
    await expect(m.ag.criarCota(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, { destinoId: ator.estabelecimentoId, inicio: dia, fim: dia, quantidade: 5 } as never)).rejects.toThrow(/negado/);
    const cota = await m.ag.criarCota(m.db, ator, { destinoId: ator.estabelecimentoId, origemId: orig.id, profissionalId: profId, inicio: dia, fim: dia, quantidade: 1 } as never);
    const l = (await m.ag.listarCotas(m.db, ator)).find((x) => x.id === cota.id)!;
    expect([l.usado, l.saldo, l.origem, l.destino.length > 0, l.bloqueia]).toEqual([1, 0, `Origem Cota ${suf}`, true, false]); // a1 consumiu; a própria unidade (propria) não é desta origem
    const a2 = await m.ag.agendar(m.db, deOrigem, { horarioId: h3, cidadaoId: c2 });
    expect(a2.avisos[0]).toMatch(/Cota esgotada \(1 de 1\), mas sem bloqueio/); // avisa e agenda

    // bloqueando, o próximo é recusado; desativada, volta a agendar
    await m.ag.alterarCota(m.db, ator, cota.id, { bloqueia: true });
    await m.ag.cancelarAgendamento(m.db, ator, a2.id, "teste de cota");
    const livres2 = await m.ag.horariosLivres(m.db, deOrigem, { estabelecimentoId: ator.estabelecimentoId, profissionalId: profId, dia });
    await expect(m.ag.agendar(m.db, deOrigem, { horarioId: livres2[0].id, cidadaoId: c2 })).rejects.toThrow(/Cota esgotada: 1 de 1/); // cancelado não conta; a1 sim
    await m.ag.alterarCota(m.db, ator, cota.id, { ativa: false });
    const a3 = await m.ag.agendar(m.db, deOrigem, { horarioId: livres2[0].id, cidadaoId: c2 });
    expect(a3.avisos).toEqual([]);
    await expect(m.ag.alterarCota(m.db, ator, cota.id, {})).rejects.toThrow(/Nada a alterar/);
    expect((await m.ag.listarCotas(m.db, ator)).find((x) => x.id === cota.id)!.ativa).toBe(false);
    for (const x of [a1, propria, a3]) await m.ag.cancelarAgendamento(m.db, ator, x.id, "limpeza");
  });
  it("agenda, impede duplo agendamento e libera após cancelar", async () => {
    const dia = (await m.ag.listarDia(m.db, ator, longe)).filter((x) => x.h.profissionalId === profId);
    const h = dia[0].h.id;
    const a1 = await m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c1 });
    await expect(m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c2 })).rejects.toThrow(/ocupado/);
    await m.ag.cancelarAgendamento(m.db, ator, a1.id);
    await expect(m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c2 })).resolves.toBeTruthy();
  });
  it("transfere o agendamento para outro horário livre e recusa ocupado ou igual", async () => {
    const dia = (await m.ag.listarDia(m.db, ator, longe)).filter((x) => x.h.profissionalId === profId);
    const livre = dia.find((x) => !x.agendamento)!.h.id;
    const ocupado = dia.find((x) => x.agendamento)!;
    await expect(m.ag.transferirAgendamento(m.db, ator, ocupado.agendamento!.a.id, ocupado.h.id)).rejects.toThrow(/já está/);
    await m.ag.transferirAgendamento(m.db, ator, ocupado.agendamento!.a.id, livre);
    const depois = (await m.ag.listarDia(m.db, ator, longe)).filter((x) => x.h.profissionalId === profId);
    expect(depois.find((x) => x.h.id === livre)?.agendamento?.a.id).toBe(ocupado.agendamento!.a.id);
    expect(depois.find((x) => x.h.id === ocupado.h.id)?.agendamento).toBeNull();
    await m.ag.transferirAgendamento(m.db, ator, ocupado.agendamento!.a.id, ocupado.h.id); // devolve ao horário original (outros testes dependem dele)
  });
  it("chegada com risco, faltante e desmarcar; filtro por profissional", async () => {
    const dia = (await m.ag.listarDia(m.db, ator, longe, profId));
    const livres = dia.filter((x) => !x.agendamento);
    const a = await m.ag.agendar(m.db, ator, { horarioId: livres[0].h.id, cidadaoId: c1 });
    const b = await m.ag.agendar(m.db, ator, { horarioId: livres[1].h.id, cidadaoId: c2 });
    await m.ag.mudarSituacao(m.db, ator, a.id, "CHEGOU", "URGENTE");
    const vista = (await m.ag.listarDia(m.db, ator, longe, profId)).find((x) => x.agendamento?.a.id === a.id)!.agendamento!.a;
    expect([vista.status, vista.risco, !!vista.chegouEm]).toEqual(["CHEGOU", "URGENTE", true]);
    await m.ag.mudarSituacao(m.db, ator, b.id, "FALTOU");
    await expect(m.ag.mudarSituacao(m.db, ator, b.id, "CHEGOU")).rejects.toThrow(/finalizado/); // faltante não volta
    await m.ag.mudarSituacao(m.db, ator, a.id, "DESMARCAR");
    await expect(m.ag.mudarSituacao(m.db, { ...ator, perfil: "RECEPCAO" }, a.id, "FALTOU")).rejects.toThrow();
    expect((await m.ag.listarDia(m.db, ator, longe, "00000000-0000-4000-8000-000000000000")).length).toBe(0);
  });
  it("concorrência: só uma de duas marcações simultâneas vence", async () => {
    const dia = (await m.ag.listarDia(m.db, ator, longe)).filter((x) => x.h.profissionalId === profId);
    const h = dia[1].h.id;
    const r = await Promise.allSettled([m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c1 }), m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c2 })]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });
  it("ficha de atendimento ambulatorial: só da unidade, na ordem pedida, e exige seleção", async () => {
    const dia = (await m.ag.listarDia(m.db, ator, longe, profId)).filter((x) => x.agendamento);
    const ids = dia.slice(0, 2).map((x) => x.agendamento!.a.id);
    const f = await m.ag.faasParaImpressao(m.db, ator, [...ids].reverse());
    expect(f.map((x) => x.id)).toEqual([...ids].reverse());
    expect(f[0].unidade).toBeTruthy();
    await expect(m.ag.faasParaImpressao(m.db, ator, [])).rejects.toThrow(/Nenhum/);
    await expect(m.ag.faasParaImpressao(m.db, { ...ator, estabelecimentoId: ator.usuarioId }, ids)).rejects.toThrow(/não encontrado/);
    await expect(m.ag.faasParaImpressao(m.db, { ...ator, perfil: "FARMACEUTICO" }, ids)).rejects.toThrow(/negado/);
  });
  it("MDC: lista os horários do profissional na janela; modelo em branco não traz paciente, o 3 traz endereço", async () => {
    const todos = (await m.ag.listarDia(m.db, ator, longe, profId));
    const ocupados = todos.filter((x) => x.agendamento && x.agendamento.a.status !== "CANCELADO");
    expect(ocupados.length).toBeGreaterThan(0);
    const m1 = await m.ag.mapaDiarioConsultas(m.db, ator, { dia: longe, prof: profId, modelo: "1" });
    expect(m1.linhas).toHaveLength(todos.length);
    expect(m1.linhas.filter((l) => l.paciente)).toHaveLength(ocupados.length);
    expect(m1.profissional.nome).toContain("Prof Teste");
    const branco = await m.ag.mapaDiarioConsultas(m.db, ator, { dia: longe, prof: profId, modelo: "branco" });
    expect(branco.linhas).toHaveLength(todos.length);
    expect(branco.linhas.every((l) => l.paciente === null)).toBe(true);
    const horaPrimeira = m1.linhas[0].hora;
    const janela = await m.ag.mapaDiarioConsultas(m.db, ator, { dia: longe, prof: profId, modelo: "3", de: horaPrimeira, ate: horaPrimeira });
    expect(janela.linhas.map((l) => l.hora)).toEqual([horaPrimeira]);
    await expect(m.ag.mapaDiarioConsultas(m.db, ator, { dia: longe, prof: profId, modelo: "9" as never })).rejects.toThrow();
    await expect(m.ag.mapaDiarioConsultas(m.db, ator, { dia: "ontem", prof: profId, modelo: "1" })).rejects.toThrow(/Data/);
    await expect(m.ag.mapaDiarioConsultas(m.db, { ...ator, perfil: "FARMACEUTICO" }, { dia: longe, prof: profId, modelo: "1" })).rejects.toThrow(/negado/);
  });
  it("bloqueia passado, cidadão inativo e perfil sem permissão", async () => {
    await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia: "2020-01-02", horaInicio: "08:00", horaFim: "08:20", duracaoMin: 20 });
    const ant = (await m.ag.listarDia(m.db, ator, "2020-01-02")).find((x) => x.h.profissionalId === profId)!.h.id;
    await expect(m.ag.agendar(m.db, ator, { horarioId: ant, cidadaoId: c1 })).rejects.toThrow(/passado/);
    const dia = (await m.ag.listarDia(m.db, ator, longe)).filter((x) => x.h.profissionalId === profId);
    await m.cid.excluirCidadao(m.db, ator, c2);
    await expect(m.ag.agendar(m.db, ator, { horarioId: dia[2].h.id, cidadaoId: c2 })).rejects.toThrow(/inativo/);
    await expect(m.ag.agendar(m.db, { ...ator, perfil: "MEDICO" }, { horarioId: dia[2].h.id, cidadaoId: c1 })).rejects.toThrow(/Acesso negado/);
  });
  it("grava urgência, demanda imediata e observação; encaixe só em horário ocupado e sem repetir o paciente", async () => {
    await m.ag.gerarHorarios(m.db, ator, { profissionalId: profId, dia: longe2, horaInicio: "08:00", horaFim: "09:00", duracaoMin: 20 });
    const dia = (await m.ag.listarDia(m.db, ator, longe2)).filter((x) => x.h.profissionalId === profId);
    const h = dia[0].h.id;
    const [p1, p2] = await Promise.all(["31", "32"].map(async (n, i) => (await m.cid.criarCidadao(m.db, ator, { nome: `Encaixe ${i} ${suf}`, nascimento: "1982-01-01", sexo: "M", cns: cns("8980" + n + "3" + suf) } as never)).id));
    c3 = p1; c4 = p2;
    await expect(m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c3, encaixe: true })).rejects.toThrow(/Horário livre/);
    const r = await m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c3, urgencia: true, demandaImediata: true, observacao: "  dor forte  " });
    expect(r).toMatchObject({ urgencia: true, demandaImediata: true, encaixe: false, observacao: "dor forte" });
    await expect(m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c4 })).rejects.toThrow(/ocupado/); // sem encaixe, o horário segue único
    await expect(m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c3, encaixe: true })).rejects.toThrow(/já agendado/);
    const e = await m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c4, encaixe: true, observacao: "x".repeat(300) });
    expect(e.encaixe).toBe(true);
    await expect(m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c4, encaixe: true, observacao: "x".repeat(301) })).rejects.toThrow();
    const linha = (await m.ag.listarDia(m.db, ator, longe2)).find((x) => x.h.id === h)!;
    expect(linha.agendamento?.a.id).toBe(r.id);
    expect(linha.encaixes.map((x) => x.a.id)).toEqual([e.id]);
  });
  it("motivo do cancelamento é gravado ao desmarcar e validado (3 a 120 caracteres)", async () => {
    const dia = (await m.ag.listarDia(m.db, ator, longe2)).filter((x) => x.h.profissionalId === profId);
    const h = dia[2].h.id;
    const a = await m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c3 });
    await expect(m.ag.mudarSituacao(m.db, ator, a.id, "DESMARCAR", undefined, "ab")).rejects.toThrow(/ao menos 3/);
    await m.ag.mudarSituacao(m.db, ator, a.id, "DESMARCAR", undefined, "Paciente viajou");
    const [x] = await m.db.select().from(m.schema.agendamento).where(eq(m.schema.agendamento.id, a.id));
    expect(x).toMatchObject({ status: "CANCELADO", motivoCancelamento: "Paciente viajou" });
    const b = await m.ag.agendar(m.db, ator, { horarioId: h, cidadaoId: c4 });
    await m.ag.cancelarAgendamento(m.db, ator, b.id, "Pediu cancelamento");
    const [y] = await m.db.select().from(m.schema.agendamento).where(eq(m.schema.agendamento.id, b.id));
    expect(y.motivoCancelamento).toBe("Pediu cancelamento");
  });
  it("Agenda Integrada: vagas por profissional e dia (total, ocupadas e livres), com filtros e sem contar encaixe como ocupação", async () => {
    const r = await m.ag.vagasIntegradas(m.db, ator, { de: longe2, ate: longe2, profissionalId: profId } as never);
    expect(r).toHaveLength(1);
    // dia longe2: 3 horários; o 1º está ocupado (+1 encaixe, que não conta), o 3º foi ocupado e desmarcado
    expect(r[0]).toMatchObject({ dia: longe2, profissionalId: profId, total: 3, ocupadas: 1, livres: 2 });
    expect((await m.ag.vagasIntegradas(m.db, ator, { de: longe2, ate: longe2, profissionalId: profId, somenteComVagas: true } as never))).toHaveLength(1);
    expect(await m.ag.vagasIntegradas(m.db, ator, { de: longe2, ate: longe2, profissionalId: profId, cbo: "999999" } as never)).toHaveLength(0); // CBO do profissional de teste é nulo
    await expect(m.ag.vagasIntegradas(m.db, ator, { de: "2026-12-10", ate: "2026-12-01" } as never)).rejects.toThrow(/data inicial/);
    await expect(m.ag.vagasIntegradas(m.db, ator, { de: "2026-01-01", ate: "2026-12-31" } as never)).rejects.toThrow(/92 dias/);
    await expect(m.ag.vagasIntegradas(m.db, { ...ator, perfil: "FATURAMENTO" as const }, { de: longe2, ate: longe2 } as never)).rejects.toThrow(/negado/);
  });
});
