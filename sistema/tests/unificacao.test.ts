import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, isNull } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);

describe("unificação de cadastros (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); u: typeof import("@/server/unificacao"); cid: typeof import("@/server/cidadao"); i: typeof import("@/server/interacao"); t: typeof import("@/server/triagem") };
  const novo = async (nome: string, base: string, extra: Record<string, string> = {}) => (await m.cid.criarCidadao(m.db, ator, { nome: `${nome} ${suf}`, nascimento: "1980-08-08", sexo: "F", cns: cns(base + "55" + suf), ...extra } as never)).id;
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, u: await import("@/server/unificacao"), cid: await import("@/server/cidadao"), i: await import("@/server/interacao"), t: await import("@/server/triagem") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("move os registros do duplicado, copia o documento que faltava e a desunificação devolve só o que foi movido", async () => {
    const destino = await novo("Unif Destino", "89840"), origem = await novo("Unif Origem", "89841");
    await m.db.update(m.s.cidadao).set({ cpf: `${String(Date.now()).slice(-11)}` }).where(eq(m.s.cidadao.id, origem));
    const cpf = (await m.db.select({ c: m.s.cidadao.cpf }).from(m.s.cidadao).where(eq(m.s.cidadao.id, origem)))[0].c!;
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: origem, pesoKg: "70" } as never);
    await m.i.registrarInteracao(m.db, ator, { cidadaoId: origem, tipo: "CONSULTA", observacao: "Contato do duplicado" });
    await m.t.registrarTriagem(m.db, ator, { cidadaoId: destino, pesoKg: "71" } as never); // já do destino: não pode ser mexido

    const previa = await m.u.previaUnificacao(m.db, ator, destino, origem);
    expect(previa.total).toBe(2);
    expect(previa.tabelas.map((x) => x.tabela).sort()).toEqual(["interacao_usuario", "triagem"]);

    const r = await m.u.unificarCadastros(m.db, ator, { destinoId: destino, origemId: origem, motivo: "Cadastro duplicado" });
    expect(r.totalMovidos).toBe(2);
    const triDestino = await m.db.select().from(m.s.triagem).where(eq(m.s.triagem.cidadaoId, destino));
    expect(triDestino).toHaveLength(2);
    expect((await m.db.select().from(m.s.triagem).where(eq(m.s.triagem.cidadaoId, origem)))).toHaveLength(0);
    const [o] = await m.db.select().from(m.s.cidadao).where(eq(m.s.cidadao.id, origem));
    const [d] = await m.db.select().from(m.s.cidadao).where(eq(m.s.cidadao.id, destino));
    expect([o.ativo, o.excluidoEm !== null, d.cpf]).toEqual([false, true, cpf]);
    expect((await m.cid.buscarCidadaos(m.db, ator, cpf)).map((x) => x.id)).toEqual([destino]); // busca acha só o destino

    await m.t.registrarTriagem(m.db, ator, { cidadaoId: destino, pesoKg: "72" } as never); // ganho posterior do destino
    const h = await m.u.historicoUnificacoes(m.db, ator, 5);
    expect(h[0].u.id).toBe(r.id);
    const des = await m.u.desfazerUnificacao(m.db, ator, r.id);
    expect(des.devolvidos).toBe(2);
    expect((await m.db.select().from(m.s.triagem).where(eq(m.s.triagem.cidadaoId, origem)))).toHaveLength(1);
    expect((await m.db.select().from(m.s.triagem).where(eq(m.s.triagem.cidadaoId, destino)))).toHaveLength(2); // o do destino e o ganho posterior
    const [o2] = await m.db.select().from(m.s.cidadao).where(eq(m.s.cidadao.id, origem));
    const [d2] = await m.db.select().from(m.s.cidadao).where(eq(m.s.cidadao.id, destino));
    expect([o2.ativo, o2.excluidoEm, d2.cpf]).toEqual([true, null, null]);
    await expect(m.u.desfazerUnificacao(m.db, ator, r.id)).rejects.toThrow(/já foi desfeita/);
  });
  it("recusa dados inválidos, já unificado e perfil sem permissão", async () => {
    const a = await novo("Unif A", "89842"), b = await novo("Unif B", "89843");
    await expect(m.u.unificarCadastros(m.db, ator, { destinoId: a, origemId: a, motivo: "mesmo cadastro" })).rejects.toThrow(/diferentes/);
    await expect(m.u.unificarCadastros(m.db, ator, { destinoId: a, origemId: b, motivo: "x" })).rejects.toThrow(/motivo/i);
    await expect(m.u.unificarCadastros(m.db, { ...ator, perfil: "RECEPCAO" }, { destinoId: a, origemId: b, motivo: "sem permissão" })).rejects.toThrow(/negado/);
    await expect(m.u.desfazerUnificacao(m.db, { ...ator, perfil: "RECEPCAO" }, crypto.randomUUID())).rejects.toThrow(/negado/);
    await m.u.unificarCadastros(m.db, ator, { destinoId: a, origemId: b, motivo: "Duplicidade confirmada" });
    await expect(m.u.unificarCadastros(m.db, ator, { destinoId: a, origemId: b, motivo: "de novo" })).rejects.toThrow(/já unificado/);
  });
  it("não unifica quando os dois têm gestação ativa e nada é movido", async () => {
    const a = await novo("Unif Gest A", "89844"), b = await novo("Unif Gest B", "89845");
    const gest = { estabelecimentoId: ator.estabelecimentoId, dum: "2026-10-01", dpp: "2027-07-08" };
    await m.db.insert(m.s.gestacao).values([{ ...gest, cidadaoId: a }, { ...gest, cidadaoId: b }]);
    await m.i.registrarInteracao(m.db, ator, { cidadaoId: b, tipo: "CONSULTA", observacao: "Não pode ser movida" });
    await expect(m.u.unificarCadastros(m.db, ator, { destinoId: a, origemId: b, motivo: "Tentativa com conflito" })).rejects.toThrow(/incompatíveis em "gestacao"/);
    expect((await m.db.select().from(m.s.interacaoUsuario).where(eq(m.s.interacaoUsuario.cidadaoId, b)))).toHaveLength(1); // transação desfeita
    expect((await m.db.select().from(m.s.cidadao).where(and(eq(m.s.cidadao.id, b), isNull(m.s.cidadao.excluidoEm))))).toHaveLength(1);
  });
});
