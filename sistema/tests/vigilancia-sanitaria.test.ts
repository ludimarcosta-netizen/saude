import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { cnpjValido } from "@/lib/domain/cnpj";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);
const PROC = "0102010170"; // INSPEÇÃO DOS ESTABELECIMENTOS SUJEITOS À VIGILÂNCIA SANITÁRIA
function cnpj(base12: string) {
  const dv = (b: string) => { const p = b.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const r = b.split("").reduce((a, c, i) => a + Number(c) * p[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(base12); return base12 + d1 + dv(base12 + d1);
}
const hojeBr = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const futuro = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);

describe("vigilância sanitária: estabelecimentos e visitas (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); v: typeof import("@/server/vigilancia-sanitaria") };
  let est = "", agente = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, v: await import("@/server/vigilancia-sanitaria") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    [{ id: agente }] = await db.insert(s.usuario).values({ login: `visa-${suf}`, nome: `Agente VISA ${suf}`, senhaHash: "x", cns: "700000000000005", cbo: "515105" }).returning({ id: s.usuario.id });
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("valida CNPJ e CPF pelo tipo de pessoa, impede documento repetido e busca por nome ou documento", async () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000182")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    const doc = cnpj(`${suf}00`.padStart(8, "1") + "0001");
    await expect(m.v.cadastrarEstabelecimentoVisa(m.db, ator, { tipoPessoa: "J", nome: "Padaria Teste", documento: "11222333000182" })).rejects.toThrow(/CNPJ inválido/);
    await expect(m.v.cadastrarEstabelecimentoVisa(m.db, ator, { tipoPessoa: "F", nome: "Maria Teste", documento: doc })).rejects.toThrow(/CPF inválido/);
    await expect(m.v.cadastrarEstabelecimentoVisa(m.db, ator, { tipoPessoa: "J", nome: "Pa" } as never)).rejects.toThrow(/nome ou a razão/);
    await expect(m.v.cadastrarEstabelecimentoVisa(m.db, { ...ator, perfil: "RECEPCAO" }, { tipoPessoa: "J", nome: "Padaria Teste", documento: doc })).rejects.toThrow(/negado/);
    const e = await m.v.cadastrarEstabelecimentoVisa(m.db, ator, { tipoPessoa: "J", nome: `Padaria Pão Quente ${suf}`, nomeFantasia: `Pão Quente ${suf}`, documento: ` ${doc} `, cnaes: ["1091101"], areaM2: "85,5" as never, cep: "75000000" });
    est = e.id;
    expect(e).toMatchObject({ documento: doc, areaM2: "85.50", cnaes: ["1091101"], ativo: true });
    await expect(m.v.cadastrarEstabelecimentoVisa(m.db, ator, { tipoPessoa: "J", nome: "Outra", documento: doc })).rejects.toThrow(/Já existe/);
    await expect(m.v.cadastrarEstabelecimentoVisa(m.db, ator, { tipoPessoa: "J", nome: "Outra", cnaes: ["123"] })).rejects.toThrow(/CNAE/);
    expect((await m.v.buscarEstabelecimentosVisa(m.db, ator, `quente ${suf}`)).map((x) => x.id)).toContain(est);
    expect((await m.v.buscarEstabelecimentosVisa(m.db, ator, doc)).map((x) => x.id)).toContain(est);
    expect((await m.v.buscarEstabelecimentosVisa(m.db, ator, `fantasia inexistente ${suf}`))).toHaveLength(0);
  });

  it("visita realizada exige procedimento válido e data não futura, e gera produção do agente (origem VISA)", async () => {
    const base = { estabelecimentoVisaId: est, data: hojeBr, agentes: [agente], processo: `P-${suf}` };
    await expect(m.v.registrarVisita(m.db, ator, { ...base, itens: [] })).rejects.toThrow(/ao menos um procedimento/);
    await expect(m.v.registrarVisita(m.db, ator, { ...base, data: futuro, itens: [{ procedimento: PROC }] })).rejects.toThrow(/futura/);
    await expect(m.v.registrarVisita(m.db, ator, { ...base, itens: [{ procedimento: "0000000001" }] })).rejects.toThrow(/não existe/);
    await expect(m.v.registrarVisita(m.db, ator, { ...base, agentes: ["a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6"], itens: [{ procedimento: PROC }] })).rejects.toThrow(/Agente inexistente/);
    await expect(m.v.registrarVisita(m.db, ator, { ...base, estabelecimentoVisaId: "a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6", itens: [{ procedimento: PROC }] })).rejects.toThrow(/Estabelecimento inexistente/);
    const v = await m.v.registrarVisita(m.db, ator, { ...base, itens: [{ procedimento: PROC, observacao: "alvará exposto" }, { procedimento: "0102010463" }] });
    expect(v).toMatchObject({ situacao: "REALIZADA", processo: `P-${suf}` });
    const itens = await m.db.select().from(m.s.visaVisitaItem).where(eq(m.s.visaVisitaItem.visitaId, v.id));
    expect(itens).toHaveLength(2);
    const prod = await m.db.select().from(m.s.producaoAmbulatorial).where(eq(m.s.producaoAmbulatorial.chave, `VISA:${itens[0].id}`));
    expect(prod[0]).toMatchObject({ origem: "VISA", profissionalId: agente, cbo: "515105", cidadaoId: null, estabelecimentoId: ator.estabelecimentoId, data: hojeBr, quantidade: 1 });
    const lista = await m.v.listarVisitas(m.db, ator, { de: hojeBr, ate: hojeBr });
    const x = lista.find((l) => l.v.id === v.id)!;
    expect(x.itens).toHaveLength(2); expect(x.nomesAgentes).toEqual([`Agente VISA ${suf}`]);
  });

  it("visita agendada não leva procedimentos; conclui, gera produção uma vez; só a agendada cancela", async () => {
    await expect(m.v.registrarVisita(m.db, ator, { estabelecimentoVisaId: est, data: futuro, situacao: "AGENDADA", itens: [{ procedimento: PROC }] })).rejects.toThrow(/não leva procedimentos/);
    const a = await m.v.registrarVisita(m.db, ator, { estabelecimentoVisaId: est, data: futuro, hora: "09:30", situacao: "AGENDADA", agentes: [agente] });
    expect(a.situacao).toBe("AGENDADA");
    await expect(m.v.concluirVisita(m.db, ator, a.id, { itens: [{ procedimento: PROC }] })).rejects.toThrow(/ainda não aconteceu/);
    await m.v.cancelarVisita(m.db, ator, a.id);
    await expect(m.v.cancelarVisita(m.db, ator, a.id)).rejects.toThrow(/Só visita agendada/);
    const b = await m.v.registrarVisita(m.db, ator, { estabelecimentoVisaId: est, data: hojeBr, situacao: "AGENDADA", agentes: [agente] });
    await expect(m.v.concluirVisita(m.db, ator, b.id, { itens: [] })).rejects.toThrow(/ao menos um procedimento/);
    await m.v.concluirVisita(m.db, ator, b.id, { itens: [{ procedimento: PROC, executorId: agente }] });
    await expect(m.v.concluirVisita(m.db, ator, b.id, { itens: [{ procedimento: PROC }] })).rejects.toThrow(/já concluída/);
    const [it] = await m.db.select().from(m.s.visaVisitaItem).where(eq(m.s.visaVisitaItem.visitaId, b.id));
    expect((await m.db.select().from(m.s.producaoAmbulatorial).where(eq(m.s.producaoAmbulatorial.chave, `VISA:${it.id}`)))).toHaveLength(1);
    await expect(m.v.cancelarVisita(m.db, ator, b.id)).rejects.toThrow(/Só visita agendada/);
    await expect(m.v.listarVisitas(m.db, { ...ator, perfil: "RECEPCAO" }, { de: hojeBr, ate: hojeBr })).rejects.toThrow(/negado/);
  });
});
