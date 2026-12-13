import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const diasAtras = (n: number) => new Date(Date.parse(`${hoje}T12:00:00Z`) - n * 86400000).toISOString().slice(0, 10);

describe("membros da equipe e INE do profissional (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); t: typeof import("@/server/territorio") };
  let e1 = "", e2 = "", p1 = "", p2 = "", outraUnidade = "";
  const ine = (n: number) => "9" + suf + String(n).padStart(3, "0"); // 10 dígitos
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, t: await import("@/server/territorio") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    e1 = (await m.t.criarEquipe(db, ator, { ine: ine(1), nome: `Equipe A ${suf}` })).id;
    e2 = (await m.t.criarEquipe(db, ator, { ine: ine(2), nome: `Equipe B ${suf}` })).id;
    const prof = async (n: string, acessar = true) => { const [x] = await db.insert(s.usuario).values({ login: `em-${n}-${suf}`, nome: `Prof ${n} ${suf}`, senhaHash: "x" } as never).returning(); if (acessar) await db.insert(s.acesso).values({ usuarioId: x.id, estabelecimentoId: ator.estabelecimentoId, perfil: "ENFERMEIRO" } as never); return x.id; };
    p1 = await prof("um"); p2 = await prof("dois");
    outraUnidade = await prof("sem", false);
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("adiciona membro com validações, impede duplicidade ativa e recusa profissional sem acesso, equipe de outra unidade e data futura", async () => {
    await expect(m.t.adicionarMembro(m.db, ator, { equipeId: e1, usuarioId: outraUnidade })).rejects.toThrow(/sem acesso/);
    await expect(m.t.adicionarMembro(m.db, ator, { equipeId: e1, usuarioId: p1, microarea: "1" })).rejects.toThrow(/2 dígitos/);
    await expect(m.t.adicionarMembro(m.db, ator, { equipeId: e1, usuarioId: p1, entradaEm: "2999-01-01" })).rejects.toThrow(/futura/);
    await expect(m.t.adicionarMembro(m.db, ator, { equipeId: "a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6", usuarioId: p1 })).rejects.toThrow(/Equipe não encontrada/);
    await expect(m.t.adicionarMembro(m.db, { ...ator, perfil: "FATURAMENTO" as const }, { equipeId: e1, usuarioId: p1 })).rejects.toThrow(/negado/);
    const mb = await m.t.adicionarMembro(m.db, ator, { equipeId: e1, usuarioId: p1, microarea: "03", equipeMinima: true, entradaEm: diasAtras(30) });
    expect(mb).toMatchObject({ equipeId: e1, usuarioId: p1, microarea: "03", equipeMinima: true, entradaEm: diasAtras(30), saidaEm: null });
    await expect(m.t.adicionarMembro(m.db, ator, { equipeId: e1, usuarioId: p1 })).rejects.toThrow(/já é membro ativo/);
    const [outra] = await m.db.insert(m.s.estabelecimento).values({ cnes: `8${suf}0`, nome: `Outra ${suf}`, tipo: "UBS" } as never).returning();
    await expect(m.t.adicionarMembro(m.db, { ...ator, estabelecimentoId: outra.id }, { equipeId: e1, usuarioId: p1 })).rejects.toThrow(/Equipe não encontrada/);
  });

  it("encerra o vínculo (saída entre a entrada e hoje), permite reentrada e lista só os ativos", async () => {
    const [ativo] = (await m.t.equipesComMembros(m.db, ator)).find((e) => e.id === e1)!.membros;
    await expect(m.t.encerrarMembro(m.db, ator, ativo.m.id, diasAtras(40))).rejects.toThrow(/anterior à entrada/);
    await expect(m.t.encerrarMembro(m.db, ator, ativo.m.id, "2999-01-01")).rejects.toThrow(/futura/);
    await m.t.encerrarMembro(m.db, ator, ativo.m.id, diasAtras(5));
    await expect(m.t.encerrarMembro(m.db, ator, ativo.m.id)).rejects.toThrow(/já encerrado/);
    expect((await m.t.equipesComMembros(m.db, ator)).find((e) => e.id === e1)!.membros).toHaveLength(0);
    await expect(m.t.adicionarMembro(m.db, ator, { equipeId: e1, usuarioId: p1, entradaEm: diasAtras(2) })).resolves.toBeTruthy(); // volta à equipe
  });

  it("INE do profissional: equipe ativa; com duas, a de entrada mais antiga; sem vínculo ativo não tem INE", async () => {
    await m.t.adicionarMembro(m.db, ator, { equipeId: e2, usuarioId: p1, entradaEm: diasAtras(1) });
    await m.t.adicionarMembro(m.db, ator, { equipeId: e2, usuarioId: p2, entradaEm: diasAtras(1) });
    const ines = await m.t.inePorProfissional(m.db, ator.estabelecimentoId);
    expect(ines.get(p1)).toBe(ine(1)); // entrou na equipe A (há 2 dias) antes da B (há 1 dia)
    expect(ines.get(p2)).toBe(ine(2));
    expect(ines.has(outraUnidade)).toBe(false);
    const todos = (await m.t.equipesComMembros(m.db, ator)).flatMap((e) => e.membros).filter((x) => x.m.usuarioId === p2);
    await m.t.encerrarMembro(m.db, ator, todos[0].m.id);
    expect((await m.t.inePorProfissional(m.db, ator.estabelecimentoId)).has(p2)).toBe(false);
  });
});
