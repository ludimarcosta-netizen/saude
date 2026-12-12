import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const dia = new Date(Date.now() + (2000 + Math.floor(Math.random() * 20000)) * 86400000);
const em = (h: number, m = 0) => new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), h, m));

describe("centro cirúrgico e UTI (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; c: typeof import("@/server/cirurgia"); u: typeof import("@/server/uti"); i: typeof import("@/server/internacao"); cid: typeof import("@/server/cidadao"); s: typeof import("@/db/schema") };
  const ids: Record<string, string> = {};
  let proc = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/cirurgia"), u: await import("@/server/uti"), i: await import("@/server/internacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    [{ codigo: proc }] = await db.select({ codigo: s.sigtapProcedimento.codigo }).from(s.sigtapProcedimento).limit(1);
    ids.sala = (await m.c.criarSala(db, ator, { codigo: `CC-${suf}`, nome: "Sala 1" })).id;
    ids.p = (await m.cid.criarCidadao(db, ator, { nome: `Cirurgico ${suf}`, nascimento: "1975-05-05", sexo: "F" } as never)).id;
    ids.lutI = (await m.i.criarLeito(db, ator, { codigo: `UTI-${suf}`, setor: "UTI", tipo: "UTI" })).id;
    ids.lenf = (await m.i.criarLeito(db, ator, { codigo: `ENF-${suf}`, setor: "Clínica", tipo: "ENFERMARIA" })).id;
    ids.p2 = (await m.cid.criarCidadao(db, ator, { nome: `Intensivo ${suf}`, nascimento: "1960-05-05", sexo: "M" } as never)).id;
    ids.p3 = (await m.cid.criarCidadao(db, ator, { nome: `Enfermaria ${suf}`, nascimento: "1961-05-05", sexo: "M" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  const ag = (inicio: Date, duracao: number) => ({ cidadaoId: ids.p, salaId: ids.sala, procedimento: proc, cid10: "K35.8", anestesia: "GERAL" as const, inicioPrevisto: inicio, duracaoMin: duracao });

  it("agenda e bloqueia sobreposição na mesma sala, mas aceita horário adjacente", async () => {
    const a = await m.c.agendarCirurgia(m.db, ator, ag(em(10), 60));
    ids.c1 = a.id;
    await expect(m.c.agendarCirurgia(m.db, ator, ag(em(10, 30), 60))).rejects.toThrow(/ocupada/);
    await expect(m.c.agendarCirurgia(m.db, ator, ag(em(9, 30), 60))).rejects.toThrow(/ocupada/);
    const b = await m.c.agendarCirurgia(m.db, ator, ag(em(11, 1), 30));
    ids.c2 = b.id;
    const colada = await m.c.agendarCirurgia(m.db, ator, ag(em(11, 31), 15)); // começa exatamente quando a anterior termina
    ids.c3 = colada.id;
  });

  it("duas marcações simultâneas no mesmo horário: só uma passa", async () => {
    const r = await Promise.allSettled([m.c.agendarCirurgia(m.db, ator, ag(em(14), 60)), m.c.agendarCirurgia(m.db, ator, ag(em(14), 60))]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  });

  it("exige checklist para iniciar e concluir; fluxo completo", async () => {
    await expect(m.c.iniciarCirurgia(m.db, ator, ids.c1)).rejects.toThrow(/checklist/);
    await m.c.confirmarChecklist(m.db, ator, ids.c1, "entrada");
    await expect(m.c.iniciarCirurgia(m.db, ator, ids.c1)).rejects.toThrow(/checklist/);
    await m.c.confirmarChecklist(m.db, ator, ids.c1, "pausa");
    expect((await m.c.iniciarCirurgia(m.db, ator, ids.c1)).status).toBe("EM_ANDAMENTO");
    await expect(m.c.concluirCirurgia(m.db, ator, ids.c1)).rejects.toThrow(/checklist de saída/);
    await m.c.confirmarChecklist(m.db, ator, ids.c1, "saida");
    expect((await m.c.concluirCirurgia(m.db, ator, ids.c1)).status).toBe("CONCLUIDA");
  });

  it("cancela só agendada, com motivo; horário liberado pode ser reagendado", async () => {
    await expect(m.c.cancelarCirurgia(m.db, ator, ids.c2, "x")).rejects.toThrow(/motivo/);
    await m.c.cancelarCirurgia(m.db, ator, ids.c2, "Paciente sem jejum");
    await expect(m.c.cancelarCirurgia(m.db, ator, ids.c1, "Já concluída aqui")).rejects.toThrow(/agendada/);
    await m.c.agendarCirurgia(m.db, ator, ag(em(11, 1), 30));
  });

  it("mapa cirúrgico do dia e RBAC", async () => {
    const dd = em(0).toISOString().slice(0, 10);
    const mapa = await m.c.mapaCirurgico(m.db, ator, dd);
    expect(mapa.length).toBeGreaterThanOrEqual(3);
    await expect(m.c.agendarCirurgia(m.db, { ...ator, perfil: "RECEPCAO" }, ag(em(16), 30))).rejects.toThrow(/negado/);
    await expect(m.c.mapaCirurgico(m.db, { ...ator, perfil: "RECEPCAO" }, dd)).rejects.toThrow(/negado/);
    await expect(m.c.agendarCirurgia(m.db, ator, { ...ag(em(18), 30), procedimento: "9999999999" })).rejects.toThrow(/SIGTAP/);
  });

  it("UTI: escore só para leito de UTI, dentro da faixa, e painel mostra o último", async () => {
    const iu = await m.i.internar(m.db, ator, { cidadaoId: ids.p2, leitoId: ids.lutI, carater: "URGENCIA", cidPrincipal: "J96.0" });
    const ie = await m.i.internar(m.db, ator, { cidadaoId: ids.p3, leitoId: ids.lenf, carater: "URGENCIA", cidPrincipal: "J18.9" });
    await expect(m.u.registrarEscore(m.db, ator, { internacaoId: ie.id, tipo: "SOFA", valor: 5 })).rejects.toThrow(/UTI/);
    await expect(m.u.registrarEscore(m.db, ator, { internacaoId: iu.id, tipo: "GLASGOW", valor: 2 })).rejects.toThrow(/entre 3 e 15/);
    await expect(m.u.registrarEscore(m.db, ator, { internacaoId: iu.id, tipo: "SOFA", valor: 25 })).rejects.toThrow(/entre 0 e 24/);
    await m.u.registrarEscore(m.db, ator, { internacaoId: iu.id, tipo: "SOFA", valor: 8 });
    await m.u.registrarEscore(m.db, ator, { internacaoId: iu.id, tipo: "SOFA", valor: 6 });
    await m.u.registrarEscore(m.db, ator, { internacaoId: iu.id, tipo: "GLASGOW", valor: 13 });
    const p = (await m.u.painelUti(m.db, ator)).find((x) => x.internacaoId === iu.id)!;
    expect(p.ultimo).toEqual({ SOFA: 6, GLASGOW: 13 });
    expect((await m.u.painelUti(m.db, ator)).some((x) => x.internacaoId === ie.id)).toBe(false);
    await expect(m.u.registrarEscore(m.db, { ...ator, perfil: "RECEPCAO" }, { internacaoId: iu.id, tipo: "SOFA", valor: 1 })).rejects.toThrow(/negado/);
  });
  it("escore vazio é recusado (não vira 0)", async () => {
    const [iu] = await m.db.select().from(m.s.internacao).limit(1);
    await expect(m.u.registrarEscore(m.db, ator, { internacaoId: iu.id, tipo: "SOFA", valor: "" as never })).rejects.toThrow();
  });
});
