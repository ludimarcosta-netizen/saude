import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);
const P1 = "0202020380", P2 = "0202010279", P3 = "0202010643"; // procedimentos reais da SIGTAP do banco de teste

describe("laudo de APAC (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); l: typeof import("@/server/laudo-apac"); cid: typeof import("@/server/cidadao") };
  let pac = "", outro = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, l: await import("@/server/laudo-apac"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Apac Um ${suf}`, nascimento: "1970-03-03", sexo: "M" } as never)).id;
    outro = (await m.cid.criarCidadao(db, ator, { nome: `Apac Dois ${suf}`, nascimento: "1971-03-03", sexo: "F" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("valida procedimentos, quantidades, CIDs, repetição e limite de 5 secundários", async () => {
    const base = { cidadaoId: pac, procedimentoPrincipal: P1 };
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, procedimentoPrincipal: "123" })).rejects.toThrow(/10 dígitos/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, procedimentoPrincipal: "0000000001" })).rejects.toThrow(/não existe/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, secundarios: [{ procedimento: "0000000002", quantidade: 1 }] })).rejects.toThrow(/não existe/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, quantidadePrincipal: 0 })).rejects.toThrow(/mínima/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, quantidadePrincipal: 10000 })).rejects.toThrow(/máxima/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, cidPrincipal: "XX" })).rejects.toThrow(/CID-10 inválido/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, secundarios: [{ procedimento: P1, quantidade: 1 }] })).rejects.toThrow(/repetido/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, secundarios: [{ procedimento: P2, quantidade: 1 }, { procedimento: P2, quantidade: 2 }] })).rejects.toThrow(/repetido/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, secundarios: Array.from({ length: 6 }, (_, i) => ({ procedimento: `020201${String(i).padStart(4, "0")}`, quantidade: 1 })) })).rejects.toThrow(/No máximo 5/);
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, observacao: "x".repeat(2001) })).rejects.toThrow(/2\.000/);
    await expect(m.l.registrarLaudoApac(m.db, { ...ator, perfil: "RECEPCAO" }, base)).rejects.toThrow(/negado/);
    const [inativo] = await m.db.insert(m.s.cidadao).values({ nome: `Apac Inativo ${suf}`, chaveFonetica: "AI", nascimento: "1980-01-01", sexo: "M", ativo: false }).returning();
    await expect(m.l.registrarLaudoApac(m.db, ator, { ...base, cidadaoId: inativo.id })).rejects.toThrow(/inativo/);
  });

  it("emite o laudo, recusa atendimento de outro paciente, lista e entrega os dados para impressão com os nomes", async () => {
    const [at] = await m.db.insert(m.s.atendimento).values({ cidadaoId: pac, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, status: "FINALIZADO", finalizadoEm: new Date(), avaliacao: "x", plano: "y" } as never).returning();
    const [atOutro] = await m.db.insert(m.s.atendimento).values({ cidadaoId: outro, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, status: "FINALIZADO", finalizadoEm: new Date(), avaliacao: "x", plano: "y" } as never).returning();
    await expect(m.l.registrarLaudoApac(m.db, ator, { cidadaoId: pac, procedimentoPrincipal: P1, atendimentoId: atOutro.id })).rejects.toThrow(/Atendimento não encontrado/);
    const l = await m.l.registrarLaudoApac(m.db, ator, { cidadaoId: pac, atendimentoId: at.id, procedimentoPrincipal: P1, quantidadePrincipal: 2, secundarios: [{ procedimento: P2, quantidade: 3 }, { procedimento: P3, quantidade: 1 }], cidPrincipal: "i10", observacao: "  paciente com necessidade  " });
    expect(l).toMatchObject({ procedimentoPrincipal: P1, quantidadePrincipal: 2, cidPrincipal: "I10", observacao: "paciente com necessidade", atendimentoId: at.id });
    expect(l.secundarios).toEqual([{ procedimento: P2, quantidade: 3 }, { procedimento: P3, quantidade: 1 }]);
    expect((await m.l.laudosApacDoCidadao(m.db, ator, pac)).map((x) => x.id)).toContain(l.id);
    expect(await m.l.laudosApacDoCidadao(m.db, ator, outro)).toHaveLength(0);
    const imp = await m.l.laudoApacParaImpressao(m.db, ator, l.id);
    expect(imp.paciente).toBe(`Apac Um ${suf}`);
    expect(imp.nomes.get(P1)).toBe("HEMOGRAMA COMPLETO");
    expect(imp.nomes.get(P2)).toContain("COLESTEROL HDL");
    await expect(m.l.laudoApacParaImpressao(m.db, ator, "a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6")).rejects.toThrow(/não encontrado/);
  });
});
