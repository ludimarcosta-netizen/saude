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

describe("chegada para triagem (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; c: typeof import("@/server/chegada-triagem"); t: typeof import("@/server/triagem"); cid: typeof import("@/server/cidadao") };
  let a = "", b = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, c: await import("@/server/chegada-triagem"), t: await import("@/server/triagem"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    a = (await m.cid.criarCidadao(db, ator, { nome: `Chegada A ${suf}`, nascimento: "1985-05-05", sexo: "F", cns: cns("89809" + "55" + suf) })).id;
    b = (await m.cid.criarCidadao(db, ator, { nome: `Chegada B ${suf}`, nascimento: "1995-06-06", sexo: "M", cns: cns("89810" + "55" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra chegada, recusa repetição no dia e passa a TRIADO após a triagem com profissional destino", async () => {
    const sc = await import("@/db/schema");
    const [prof] = await m.db.insert(sc.usuario).values({ login: `ch-prof-${suf}`, nome: `Dr Chegada ${suf}`, senhaHash: "x", cbo: "225125" }).returning();
    await m.db.insert(sc.acesso).values({ usuarioId: prof.id, estabelecimentoId: ator.estabelecimentoId, perfil: "MEDICO" });
    await m.c.registrarChegada(m.db, ator, { cidadaoId: a, acompanhante: "Mãe" });
    await expect(m.c.registrarChegada(m.db, ator, { cidadaoId: a })).rejects.toThrow(/já registrou/);
    let x = (await m.c.chegadasDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === a)!;
    expect([x.situacao, x.acompanhante, x.profissionalDestinoId]).toEqual(["AGUARDANDO_TRIAGEM", "Mãe", null]);
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: a, risco: "URGENTE", pesoKg: "60", profissionalDestinoId: prof.id } as never);
    x = (await m.c.chegadasDoDia(m.db, ator, hoje)).find((i) => i.cidadaoId === a)!;
    expect([x.situacao, x.risco, x.profissionalDestinoId, x.profissionalDestino]).toEqual(["TRIADO", "URGENTE", prof.id, prof.nome]);
  });
  it("marca faltante e só permite agir em chegada aberta; exige permissão", async () => {
    const c = await m.c.registrarChegada(m.db, ator, { cidadaoId: b });
    await m.c.marcarFaltante(m.db, ator, c.id);
    await expect(m.c.registrarSaida(m.db, ator, c.id)).rejects.toThrow(/encerrada/);
    expect((await m.c.chegadasDoDia(m.db, ator, hoje)).find((i) => i.id === c.id)!.situacao).toBe("FALTANTE");
    await expect(m.c.registrarChegada(m.db, { ...ator, perfil: "FARMACEUTICO" }, { cidadaoId: b })).rejects.toThrow(/negado/);
    await expect(m.c.chegadasDoDia(m.db, ator, "amanhã")).rejects.toThrow(/Data/);
  });
  it("relatório do período: contagens por situação, espera até a primeira triagem e risco", async () => {
    const sc = await import("@/db/schema");
    const dia = new Date(Date.UTC(1990, 0, 1) + Math.floor(Math.random() * 9000) * 86400000).toISOString().slice(0, 10); // dia remoto e único por execução
    const t0 = new Date(`${dia}T10:00:00-03:00`).getTime(), min = (n: number) => new Date(t0 + n * 60000);
    const base = { estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId };
    const c = await Promise.all([0, 1].map(async (k) => (await m.cid.criarCidadao(m.db, ator, { nome: `Chegada R${k} ${suf}`, nascimento: "1990-01-01", sexo: "F", cns: cns(`8982${k}` + "55" + suf) })).id));
    const [c1, c2, c3, c4] = await Promise.all([a, b, c[0], c[1]].map(async (cid, k) => (await m.db.insert(sc.chegadaTriagem).values({ ...base, cidadaoId: cid, chegouEm: min(k * 1000) }).returning())[0]));
    await m.db.update(sc.chegadaTriagem).set({ chegouEm: min(0) }).where(eq(sc.chegadaTriagem.id, c1.id));
    await m.db.update(sc.chegadaTriagem).set({ chegouEm: min(5) }).where(eq(sc.chegadaTriagem.id, c2.id));
    await m.db.update(sc.chegadaTriagem).set({ chegouEm: min(10), faltante: true }).where(eq(sc.chegadaTriagem.id, c3.id));
    await m.db.update(sc.chegadaTriagem).set({ chegouEm: min(15) }).where(eq(sc.chegadaTriagem.id, c4.id)); // sem triagem: aguardando
    await m.db.insert(sc.triagem).values([
      { cidadaoId: a, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, medidaEm: min(10), risco: "URGENTE" },
      { cidadaoId: b, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, medidaEm: min(35), risco: "NORMAL" },
    ]);
    const r = await m.c.relatorioTriagem(m.db, ator, dia, dia);
    expect(r.total).toMatchObject({ chegadas: 4, triados: 2, faltantes: 1, aguardando: 1, saidas: 0, esperaMediaMin: 20, esperaMaxMin: 30 }); // c1: 10 min; c2: 30 min
    expect(r.riscos).toMatchObject({ URGENTE: 1, NORMAL: 1 });
    expect(r.dias).toHaveLength(1);
    await expect(m.c.relatorioTriagem(m.db, ator, dia, "2999-01-01")).rejects.toThrow(/92 dias/);
    await expect(m.c.relatorioTriagem(m.db, ator, "2020-02-02", "2020-02-01")).rejects.toThrow(/inválido/);
  });
  it("chama para a triagem só quem aguarda, separa do painel da consulta e abrevia o nome", async () => {
    const f = await import("@/server/fila-integrada");
    const novo = (await m.cid.criarCidadao(m.db, ator, { nome: `Chamado Triagem ${suf}`, nascimento: "1992-02-02", sexo: "M", cns: cns("89830" + "55" + suf) })).id;
    const ch = await m.c.registrarChegada(m.db, ator, { cidadaoId: novo });
    await expect(m.c.chamarParaTriagem(m.db, ator, ch.id, "  ")).rejects.toThrow(/local/i);
    await m.c.chamarParaTriagem(m.db, ator, ch.id, "Sala 2");
    const tri = await f.chamadasRecentes(m.db, ator, 5, "TRIAGEM");
    expect(tri[0]).toMatchObject({ local: "Sala 2" });
    expect(tri[0].nome).toBe(`Chamado ${suf[0]}.`); // nome público: primeiro nome + inicial do último
    expect((await f.chamadasRecentes(m.db, ator, 50, "CONSULTA")).some((x) => x.local === "Sala 2")).toBe(false);
    expect(await f.ultimoLocal(m.db, ator, "TRIAGEM")).toBe("Sala 2");
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: novo, risco: "NORMAL", pesoKg: "70" } as never);
    await expect(m.c.chamarParaTriagem(m.db, ator, ch.id, "Sala 2")).rejects.toThrow(/já foi triado/);
    await expect(m.c.chamarParaTriagem(m.db, { ...ator, perfil: "FATURAMENTO" }, ch.id, "Sala 2")).rejects.toThrow(/negado/);
    await expect(m.c.chamarParaTriagem(m.db, ator, crypto.randomUUID(), "Sala 2")).rejects.toThrow(/não encontrada/);
  });
});
