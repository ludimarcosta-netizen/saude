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
// dia remoto derivado do relógio (1 dia a cada segundo, ciclo de 100 anos): não repete entre execuções e não colide com o outro arquivo de teste de atividades
const dia = new Date(Date.UTC(1900, 0, 1) + (Math.floor(Date.now() / 1000) % 36500) * 86400000).toISOString().slice(0, 10);
const PROC = "0101010010";

describe("atividade coletiva (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); a: typeof import("@/server/atividade-coletiva"); cid: typeof import("@/server/cidadao") };
  let p1 = "", p2 = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, a: await import("@/server/atividade-coletiva"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    p1 = (await m.cid.criarCidadao(db, ator, { nome: `Coletiva Um ${suf}`, nascimento: "2010-03-03", sexo: "F", cns: cns("89850" + "55" + suf) })).id;
    p2 = (await m.cid.criarCidadao(db, ator, { nome: `Coletiva Dois ${suf}`, nascimento: "2011-04-04", sexo: "M", cns: cns("89851" + "55" + suf) })).id;
    await db.insert(s.sigtapProcedimento).values({ codigo: PROC, nome: "ATIVIDADE EDUCATIVA / ORIENTAÇÃO EM GRUPO NA ATENÇÃO PRIMÁRIA", sexo: "I", valorSa: 0, valorSh: 0, valorSp: 0, competencia: "202601" }).onConflictDoNothing();
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });
  const base = () => ({ data: dia, procedimento: PROC, profissionalId: ator.usuarioId, quantidade: 25, agravos: ["DIABETES" as const] });

  it("registra, calcula a competência e lista no período com resumo por procedimento", async () => {
    const a = await m.a.registrarAtividade(m.db, ator, { ...base(), observacao: "Grupo de hipertensos" });
    expect(a.competencia).toBe(dia.slice(0, 7).replace("-", ""));
    await m.a.registrarAtividade(m.db, ator, { ...base(), quantidade: 10 });
    const l = await m.a.listarAtividades(m.db, ator, { de: dia, ate: dia });
    expect(l.itens).toHaveLength(2);
    expect(l.resumo).toEqual([expect.objectContaining({ procedimento: PROC, acoes: 2, quantidade: 35 })]);
    expect(l.itens[0].proc).toContain("ATIVIDADE EDUCATIVA");
  });
  it("valida entrada: data futura, procedimento inexistente, quantidade e profissional", async () => {
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), data: "2999-01-01" })).rejects.toThrow(/futura/);
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), procedimento: "9999999999" })).rejects.toThrow(/SIGTAP/);
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), quantidade: 0 })).rejects.toThrow(/quantidade/i);
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), profissionalId: crypto.randomUUID() })).rejects.toThrow(/Profissional não encontrado/);
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), procedimento: "12" })).rejects.toThrow(/10 dígitos/);
    await expect(m.a.registrarAtividade(m.db, { ...ator, perfil: "FATURAMENTO" }, base())).rejects.toThrow(/negado/);
    await expect(m.a.listarAtividades(m.db, { ...ator, perfil: "FARMACEUTICO" })).rejects.toThrow(/negado/);
  });
  it("participantes: adiciona com medidas, recusa repetido e inativo, remove e conta os nominais", async () => {
    const a = await m.a.registrarAtividade(m.db, ator, base());
    const x = await m.a.adicionarParticipante(m.db, ator, a.id, { cidadaoId: p1, pesoKg: "35,5" as never, alturaCm: "140" as never, cessouFumo: false });
    expect([x.pesoKg, x.alturaCm]).toEqual(["35.50", "140.0"]);
    await m.a.adicionarParticipante(m.db, ator, a.id, { cidadaoId: p2 });
    await expect(m.a.adicionarParticipante(m.db, ator, a.id, { cidadaoId: p1 })).rejects.toThrow(/já está/);
    await expect(m.a.adicionarParticipante(m.db, ator, a.id, { cidadaoId: crypto.randomUUID() })).rejects.toThrow(/inativo ou inexistente/);
    expect((await m.a.detalheAtividade(m.db, ator, a.id)).participantes).toHaveLength(2);
    await m.a.removerParticipante(m.db, ator, a.id, x.id);
    await expect(m.a.removerParticipante(m.db, ator, a.id, x.id)).rejects.toThrow(/não encontrado/);
    await m.a.adicionarParticipante(m.db, ator, a.id, { cidadaoId: p1 }); // pode voltar depois de removido
    const det = await m.a.detalheAtividade(m.db, ator, a.id);
    expect(det.participantes.map((p) => p.p.cidadaoId).sort()).toEqual([p1, p2].sort());
    const l = await m.a.listarAtividades(m.db, ator, { de: dia, ate: dia });
    expect(l.itens.find((i) => i.a.id === a.id)!.nominais).toBe(2);
  });
  it("exclui a atividade só da própria unidade e some da lista", async () => {
    const a = await m.a.registrarAtividade(m.db, ator, { ...base(), quantidade: 3 });
    await expect(m.a.excluirAtividade(m.db, { ...ator, estabelecimentoId: ator.usuarioId }, a.id)).rejects.toThrow(/não encontrada/);
    await m.a.excluirAtividade(m.db, ator, a.id);
    await expect(m.a.detalheAtividade(m.db, ator, a.id)).rejects.toThrow(/não encontrada/);
    expect((await m.a.listarAtividades(m.db, ator, { de: dia, ate: dia })).itens.some((i) => i.a.id === a.id)).toBe(false);
  });
  it("público-alvo (domínio 1–17) é gravado sem repetição e em ordem; fora do domínio é recusado; PSE aceita o setor", async () => {
    const a = await m.a.registrarAtividade(m.db, ator, { ...base(), publicoAlvo: [10, 5, 5, 1] as never, pse: { setor: "SAUDE", marcadores: [] } });
    expect(a.publicoAlvo).toEqual([1, 5, 10]);
    expect(a.pse?.setor).toBe("SAUDE");
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), publicoAlvo: [18] as never })).rejects.toThrow(/Público-alvo inválido/);
    await expect(m.a.registrarAtividade(m.db, ator, { ...base(), pse: { setor: "OUTRO" as never, marcadores: [] } })).rejects.toThrow();
  });
  it("a atividade gera a produção do responsável (quantidade e CBO), some ao excluir e não se exclui depois de enviada em lote", async () => {
    const chaveDe = async (id: string) => (await m.db.select().from(m.s.producaoAmbulatorial).where(eq(m.s.producaoAmbulatorial.chave, `COLETIVA:${id}`)));
    const a = await m.a.registrarAtividade(m.db, ator, { ...base(), quantidade: 18, cbo: "223208", publicoAlvo: [1] as never });
    const [p] = await chaveDe(a.id);
    expect(p).toMatchObject({ origem: "COLETIVA", procedimento: PROC, quantidade: 18, cbo: "223208", cidadaoId: null, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, data: a.data, excluidoEm: null });
    await m.a.excluirAtividade(m.db, ator, a.id);
    expect((await chaveDe(a.id))[0].excluidoEm).not.toBeNull();
    const b = await m.a.registrarAtividade(m.db, ator, { ...base(), quantidade: 5, publicoAlvo: [1] as never });
    const [lote] = await m.db.insert(m.s.envioIntegracao).values({ sistema: "BPA", modo: "TESTE", referencia: `coletiva-${suf}`, status: "ENVIADO" }).returning();
    await m.db.update(m.s.producaoAmbulatorial).set({ loteId: lote.id }).where(eq(m.s.producaoAmbulatorial.chave, `COLETIVA:${b.id}`));
    await expect(m.a.excluirAtividade(m.db, ator, b.id)).rejects.toThrow(/já foi enviada em lote/);
    expect((await m.a.detalheAtividade(m.db, ator, b.id)).a.excluidoEm).toBeNull(); // nada mudou
  });
});
