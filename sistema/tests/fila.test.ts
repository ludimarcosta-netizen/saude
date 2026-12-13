import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("fila de atendimento e painel (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; f: typeof import("@/server/fila") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, f: await import("@/server/fila") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    // isola o teste: limpa as senhas de hoje do estabelecimento de teste
    await db.delete(schema.senha).where(eq(schema.senha.estabelecimentoId, ator.estabelecimentoId));
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("numera sem repetir, mesmo emitindo em paralelo", async () => {
    const r = await Promise.all(Array.from({ length: 8 }, () => m.f.emitirSenha(m.db, ator, false)));
    expect(new Set(r.map((s) => s.numero)).size).toBe(8);
    expect(Math.max(...r.map((s) => s.numero))).toBe(8);
  });

  it("prioritária passa na frente; depois ordem de emissão; guichês simultâneos não chamam a mesma", async () => {
    const p = await m.f.emitirSenha(m.db, ator, true);
    const [a, b] = await Promise.all([m.f.chamarProxima(m.db, ator, "1"), m.f.chamarProxima(m.db, ator, "2")]);
    expect(a!.id).not.toBe(b!.id);
    const chamadas = [a!, b!];
    expect(chamadas.some((s) => s.id === p.id)).toBe(true);
    const c = await m.f.chamarProxima(m.db, ator, "1");
    expect(c!.prioridade).toBe(false);
  });

  it("painel não expõe dados pessoais e encerra senhas", async () => {
    const pn = await m.f.painel(m.db, ator);
    expect(pn.chamadas.length).toBeGreaterThan(0);
    expect(JSON.stringify(pn)).not.toMatch(/cidadao|nome|cpf|cns/i);
    expect(pn.chamadas[0].senha).toMatch(/^[NP]\d{3}$/);
    await m.f.encerrarSenha(m.db, ator, pn.chamadas[0].id, "ATENDIDA");
    await expect(m.f.encerrarSenha(m.db, ator, pn.chamadas[0].id, "AUSENTE")).rejects.toThrow(/não está em chamada/);
  });

  it("fila vazia devolve null e perfis sem permissão são barrados", async () => {
    while (await m.f.chamarProxima(m.db, ator, "1")) { /* esvazia */ }
    expect(await m.f.chamarProxima(m.db, ator, "1")).toBeNull();
    await expect(m.f.emitirSenha(m.db, { ...ator, perfil: "FARMACEUTICO" }, false)).rejects.toThrow(/Acesso negado/);
    await expect(m.f.chamarProxima(m.db, { ...ator, perfil: "FATURAMENTO" }, "1")).rejects.toThrow(/Acesso negado/);
  });
  // por último: deixa 150 senhas na fila e os testes acima esvaziam e contam a fila
  it("estresse: 150 emissões simultâneas não repetem número, não deixam lacuna e nenhuma falha", async () => {
    const r = await Promise.all(Array.from({ length: 150 }, () => m.f.emitirSenha(m.db, ator, false)));
    const nums = r.map((x) => x.numero).sort((x, y) => x - y);
    expect(new Set(nums).size).toBe(150);
    expect(nums[149] - nums[0]).toBe(149); // contíguos
  }, 30_000); // as emissões são serializadas por advisory lock: com a suíte inteira rodando em paralelo passa dos 5 s padrão
});
