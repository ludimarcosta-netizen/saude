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
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

describe("fila do dia por risco (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; f: typeof import("@/server/fila-integrada"); t: typeof import("@/server/triagem"); cid: typeof import("@/server/cidadao") };
  let a = "", b = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, f: await import("@/server/fila-integrada"), t: await import("@/server/triagem"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    a = (await m.cid.criarCidadao(db, ator, { nome: `Fila A ${suf}`, nascimento: "1980-04-04", sexo: "F", cns: cns("89806" + "55" + suf) })).id;
    b = (await m.cid.criarCidadao(db, ator, { nome: `Fila B ${suf}`, nascimento: "1990-01-01", sexo: "M", cns: cns("89807" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("ordena por risco, usa a última triagem (reclassificação) e começa em AGUARDANDO", async () => {
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: a, risco: "NORMAL", pesoKg: "70" } as never);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: b, risco: "URGENTE", pesoKg: "80" } as never);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: a, risco: "EMERGENCIA", pesoKg: "70" } as never); // reclassificado
    const fila = await m.f.filaDoDia(m.db, ator, hoje);
    const ia = fila.findIndex((x) => x.cidadaoId === a), ib = fila.findIndex((x) => x.cidadaoId === b);
    expect(ia).toBeGreaterThanOrEqual(0);
    expect(fila[ia].risco).toBe("EMERGENCIA");
    expect(ia).toBeLessThan(ib);
    expect(fila[ia].situacao).toBe("AGUARDANDO");
  });
  it("reclassifica só quem já foi triado hoje, com rastro, e recusa risco igual ou inválido", async () => {
    const novo = (await m.cid.criarCidadao(m.db, ator, { nome: `Fila C ${suf}`, nascimento: "2000-03-03", sexo: "F", cns: cns("89813" + "55" + suf) })).id;
    await expect(m.f.reclassificarRisco(m.db, ator, novo, "URGENTE")).rejects.toThrow(/triagem antes/);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: novo, risco: "NORMAL", pesoKg: "60" } as never);
    await expect(m.f.reclassificarRisco(m.db, ator, novo, "NORMAL")).rejects.toThrow(/já está/);
    await expect(m.f.reclassificarRisco(m.db, ator, novo, "ROXO")).rejects.toThrow();
    await m.f.reclassificarRisco(m.db, ator, novo, "MUITO_URGENTE");
    const x = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === novo)!;
    expect(x.risco).toBe("MUITO_URGENTE");
    await expect(m.f.reclassificarRisco(m.db, { ...ator, perfil: "FARMACEUTICO" }, novo, "URGENTE")).rejects.toThrow(/negado/);
  });
  it("chama o paciente para o consultório, lembra o último local e mostra só o nome público no painel", async () => {
    const novo = (await m.cid.criarCidadao(m.db, ator, { nome: `Maria Aparecida Souza ${suf}`, nascimento: "1999-09-09", sexo: "F", cns: cns("89814" + "55" + suf) })).id;
    await expect(m.f.chamarPaciente(m.db, ator, novo, "Consultório 1")).rejects.toThrow(/não está na fila/);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: novo, risco: "URGENTE", pesoKg: "55" } as never);
    await expect(m.f.chamarPaciente(m.db, ator, novo, "  ")).rejects.toThrow(/local/i);
    await m.f.chamarPaciente(m.db, ator, novo, "Consultório 2");
    expect(await m.f.ultimoLocal(m.db, ator)).toBe("Consultório 2");
    const r = await m.f.chamadasRecentes(m.db, ator, 50);
    const x = r.find((i) => i.nome.startsWith("Maria") && i.local === "Consultório 2")!;
    expect(x.nome).toBe(`Maria ${suf[0]}.`.replace(`${suf[0]}.`, `${suf}`[0] + "."));
    expect(x.nome).not.toContain("Aparecida");
    await expect(m.f.chamarPaciente(m.db, { ...ator, perfil: "FARMACEUTICO" }, novo, "X")).rejects.toThrow(/negado/);
  });
  it("recusa data inválida e perfil sem leitura de prontuário", async () => {
    await expect(m.f.filaDoDia(m.db, ator, "ontem")).rejects.toThrow(/Data/);
    await expect(m.f.filaDoDia(m.db, { ...ator, perfil: "FATURAMENTO" }, hoje)).rejects.toThrow(/negado/);
  });
  it("traz a especialidade (CBO do profissional da consulta agendada hoje)", async () => {
    const sc = await import("@/db/schema");
    const [u] = await m.db.select({ cbo: sc.usuario.cbo }).from(sc.usuario).where(eq(sc.usuario.id, ator.usuarioId));
    if (!u.cbo) await m.db.update(sc.usuario).set({ cbo: "225125" }).where(eq(sc.usuario.id, ator.usuarioId));
    const cbo = u.cbo || "225125";
    const inicio = new Date(new Date(`${hoje}T00:00:00-03:00`).getTime() + (Number(suf) % 1440) * 60000 + (Number(suf.slice(0, 3)) % 60) * 1000);
    const [h] = await m.db.insert(sc.agendaHorario).values({ estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, inicio, duracaoMin: 5 }).returning();
    await m.db.insert(sc.agendamento).values({ horarioId: h.id, cidadaoId: b });
    const x = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === b)!;
    expect(x.cbos).toEqual([cbo]);
  });
  it("mostra urgência e observação do agendamento do dia na fila e lista os cancelados/desmarcados com o motivo", async () => {
    const sc = await import("@/db/schema");
    const [prof] = await m.db.insert(sc.usuario).values({ login: `fi-${suf}`, nome: `Prof Fila ${suf}`, senhaHash: "x", cbo: "225125" }).returning();
    const novo = async (n: string) => (await m.cid.criarCidadao(m.db, ator, { nome: `Fila ${n} ${suf}`, nascimento: "1985-02-02", sexo: "M", cns: cns(`8982${n}66` + suf) })).id;
    const [u, c] = [await novo("4"), await novo("5")];
    const inicio = (h: number) => new Date(`${hoje}T${String(h).padStart(2, "0")}:00:00-03:00`);
    const [h1, h2] = await m.db.insert(sc.agendaHorario).values([8, 9].map((h) => ({ estabelecimentoId: ator.estabelecimentoId, profissionalId: prof.id, inicio: inicio(h), duracaoMin: 30 }))).returning();
    await m.db.insert(sc.agendamento).values([{ horarioId: h1.id, cidadaoId: u, urgencia: true, observacao: "dor no peito" }, { horarioId: h2.id, cidadaoId: c, status: "CANCELADO", motivoCancelamento: "Paciente viajou" }]);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: u, risco: "URGENTE", pesoKg: "70" } as never);
    const x = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === u)!;
    expect(x).toMatchObject({ urgencia: true, obs: "dor no peito" });
    const cancelados = await m.f.canceladosDoDia(m.db, ator, hoje);
    expect(cancelados.find((i) => i.cidadaoId === c)).toMatchObject({ motivo: "Paciente viajou", profissional: `Prof Fila ${suf}` });
    expect(cancelados.find((i) => i.cidadaoId === u)).toBeUndefined();
    await expect(m.f.canceladosDoDia(m.db, { ...ator, perfil: "FARMACEUTICO" }, hoje)).rejects.toThrow(/negado/);
  });
  it("tempo-alvo por risco e atraso: emergência 0, muito urgente 10, urgente 60, pouco urgente 120, normal 240; só quem aguarda pode estar atrasado", async () => {
    const { TEMPO_ALVO_MIN } = await import("@/server/fila-integrada");
    expect(TEMPO_ALVO_MIN).toEqual({ EMERGENCIA: 0, MUITO_URGENTE: 10, URGENTE: 60, POUCO_URGENTE: 120, NORMAL: 240 });
    const sc = await import("@/db/schema");
    const base = Date.parse(`${hoje}T12:00:00-03:00`); // relógio fixo: a fila de hoje com "agora" = meio-dia
    const mk = async (n: string, risco: string, esperaMin: number) => {
      const id = (await m.cid.criarCidadao(m.db, ator, { nome: `Alvo ${n} ${suf}`, nascimento: "1990-01-01", sexo: "M", cns: cns(`8983${n}66` + suf) })).id;
      await m.db.insert(sc.triagem).values({ cidadaoId: id, estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, medidaEm: new Date(base - esperaMin * 60000), pesoKg: "70", risco } as never);
      return id;
    };
    const [noPrazo, atrasado, normalNoPrazo, normalAtrasado, emerg] = [await mk("1", "MUITO_URGENTE", 4), await mk("2", "MUITO_URGENTE", 30), await mk("3", "NORMAL", 200), await mk("5", "NORMAL", 241), await mk("4", "EMERGENCIA", 2)];
    const fila = await m.f.filaDoDia(m.db, ator, hoje, base);
    const de = (id: string) => fila.find((x) => x.cidadaoId === id)!;
    expect(de(noPrazo)).toMatchObject({ alvoMin: 10, atrasado: false, esperaMin: 4 });
    expect(de(atrasado)).toMatchObject({ alvoMin: 10, atrasado: true });
    expect(de(normalNoPrazo)).toMatchObject({ alvoMin: 240, atrasado: false });
    expect(de(normalAtrasado)).toMatchObject({ alvoMin: 240, atrasado: true });
    expect(de(emerg)).toMatchObject({ alvoMin: 0, atrasado: true }); // emergência: atendimento imediato
  });
  it("encaminhamento para profissional destino: aparece na fila com CBO, sobrevive à reclassificação, permite redirecionar e conclui agendamento no SOAP", async () => {
    const sc = await import("@/db/schema");
    const pr = await import("@/server/prontuario");

    const [med1] = await m.db.insert(sc.usuario).values({ login: `fi-med1-${suf}`, nome: `Dr Destino 1 ${suf}`, senhaHash: "x", cbo: "225125" }).returning();
    const [med2] = await m.db.insert(sc.usuario).values({ login: `fi-med2-${suf}`, nome: `Dr Destino 2 ${suf}`, senhaHash: "x", cbo: "225225" }).returning();
    await m.db.insert(sc.acesso).values([
      { usuarioId: med1.id, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" },
      { usuarioId: med2.id, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" },
    ]);

    const pac = (await m.cid.criarCidadao(m.db, ator, { nome: `Fila Dest ${suf}`, nascimento: "1987-07-07", sexo: "M", cns: cns("89861" + "66" + suf) })).id;
    const tri1 = await m.t.registrarTriagem(m.db, ator, { cidadaoId: pac, risco: "URGENTE", pesoKg: "78", profissionalDestinoId: med1.id } as never);

    let item = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === pac)!;
    expect(item).toMatchObject({ profissionalDestinoId: med1.id, profissionalDestino: med1.nome, urgencia: true });
    expect(item.cbos).toContain("225125");

    // Reclassificar sem passar novo destino preserva profissionalDestinoId e agendamentoId e atualiza risco do agendamento
    const rec = await m.f.reclassificarRisco(m.db, ator, pac, "MUITO_URGENTE");
    expect(rec.profissionalDestinoId).toBe(med1.id);
    expect(rec.agendamentoId).toBe(tri1.agendamentoId);
    const [ag1PosRec] = await m.db.select().from(sc.agendamento).where(eq(sc.agendamento.id, tri1.agendamentoId!));
    expect(ag1PosRec.risco).toBe("MUITO_URGENTE");

    item = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === pac)!;
    expect(item).toMatchObject({ risco: "MUITO_URGENTE", profissionalDestinoId: med1.id, profissionalDestino: med1.nome });

    // Redirecionar na reclassificação (mesmo mantendo risco) cancela agendamento urgente anterior e cria para med2
    const redir = await m.f.reclassificarRisco(m.db, ator, pac, "MUITO_URGENTE", med2.id);
    expect(redir.profissionalDestinoId).toBe(med2.id);
    expect(redir.agendamentoId).toBeTruthy();
    expect(redir.agendamentoId).not.toBe(tri1.agendamentoId);
    const [ag1Canc] = await m.db.select().from(sc.agendamento).where(eq(sc.agendamento.id, tri1.agendamentoId!));
    expect(ag1Canc).toMatchObject({ status: "CANCELADO", motivoCancelamento: "Redirecionado na triagem" });

    item = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === pac)!;
    expect(item).toMatchObject({ profissionalDestinoId: med2.id, profissionalDestino: med2.nome });
    expect(item.cbos).toContain("225225");

    // Médico destino finaliza SOAP sem informar agendamentoId explícito: agendamento CHEGOU da triagem passa para CONSULTADO
    const atorMed2 = { usuarioId: med2.id, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" as const };
    const at = await pr.iniciarAtendimento(m.db, atorMed2, { cidadaoId: pac, subjetivo: "Dor abdominal", avaliacao: "Avaliação concluída", plano: "Conduta definida" });
    await pr.finalizarAtendimento(m.db, atorMed2, at.id);

    const [ag2Final] = await m.db.select().from(sc.agendamento).where(eq(sc.agendamento.id, redir.agendamentoId!));
    expect(ag2Final.status).toBe("CONSULTADO");
    item = (await m.f.filaDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === pac)!;
    expect(item.situacao).toBe("ATENDIDO");
  });
});
