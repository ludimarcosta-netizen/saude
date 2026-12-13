import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);

describe("cor do local de chamada (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client").db; l: typeof import("@/server/locais"); sc: typeof import("@/db/schema") };
  let admin: import("@/server/cidadao").Ator, medico: import("@/server/cidadao").Ator;
  const nome = `Consultório T${suf}`;
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const sc = await import("@/db/schema");
    const l = await import("@/server/locais");
    m = { db, l, sc };
    const [e] = await db.insert(sc.estabelecimento).values({ nome: `Unidade cor local ${suf}`, cnes: `9${suf}`.slice(0, 7), tipo: "UBS" } as never).returning();
    const [u] = await db.insert(sc.usuario).values({ nome: `Admin cor ${suf}`, login: `cor${suf}`, perfil: "ADMIN", senhaHash: "x", estabelecimentoId: e.id } as never).returning();
    admin = { usuarioId: u.id, perfil: "ADMIN", estabelecimentoId: e.id } as never;
    medico = { ...admin, perfil: "MEDICO" } as never;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("grava, normaliza a cor, atualiza sem duplicar (sem diferenciar maiúsculas) e lista ordenado", async () => {
    await m.l.salvarLocal(m.db, admin, { nome, cor: "#FF0000" });
    await m.l.salvarLocal(m.db, admin, { nome: `Triagem T${suf}`, cor: "#00aa00" });
    await m.l.salvarLocal(m.db, admin, { nome: nome.toUpperCase(), cor: "#0000FF" }); // mesmo local: troca a cor
    const l = await m.l.listarLocais(m.db, medico); // quem só vê a fila lê
    expect(l.map((x) => [x.nome, x.cor])).toEqual([[nome, "#0000ff"], [`Triagem T${suf}`, "#00aa00"]]);
  });

  it("valida nome e cor no servidor e só administrador grava", async () => {
    await expect(m.l.salvarLocal(m.db, admin, { nome: "  ", cor: "#ffffff" })).rejects.toThrow(/nome/i);
    for (const cor of ["vermelho", "#fff", "#gggggg", "red;background:url(x)"]) await expect(m.l.salvarLocal(m.db, admin, { nome: "X", cor })).rejects.toThrow(/Cor inválida/);
    await expect(m.l.salvarLocal(m.db, medico, { nome: "Y", cor: "#112233" })).rejects.toThrow(/negado/);
  });

  it("cor do local da chamada: casa sem diferenciar maiúsculas e espaços; sem cadastro usa a padrão; auditoria da troca", async () => {
    const l = await m.l.listarLocais(m.db, admin);
    expect(m.l.corDoLocal(l, `  consultório t${suf} `)).toBe("#0000ff");
    expect(m.l.corDoLocal(l, "Sala sem cadastro")).toBe(m.l.COR_PADRAO);
    const aud = await m.db.select().from(m.sc.auditLog).where(and(eq(m.sc.auditLog.entidade, "local_chamada"), eq(m.sc.auditLog.acao, "ALTERACAO"), eq(m.sc.auditLog.usuarioId, admin.usuarioId)));
    expect(aud).toHaveLength(1);
    expect(aud[0].antes).toEqual({ cor: "#ff0000" });
  });

  it("exclui (lógico), não aparece mais e recria com o mesmo nome", async () => {
    const [x] = (await m.l.listarLocais(m.db, admin)).filter((y) => y.nome.startsWith("Triagem"));
    await m.l.excluirLocal(m.db, admin, x.id);
    expect((await m.l.listarLocais(m.db, admin)).map((y) => y.nome)).toEqual([nome]);
    await expect(m.l.excluirLocal(m.db, admin, x.id)).rejects.toThrow(/não encontrado/);
    await expect(m.l.excluirLocal(m.db, medico, x.id)).rejects.toThrow(/negado/);
    await m.l.salvarLocal(m.db, admin, { nome: `Triagem T${suf}`, cor: "#123456" });
    expect((await m.l.listarLocais(m.db, admin)).map((y) => y.cor)).toContain("#123456");
  });
});
