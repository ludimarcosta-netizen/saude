import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-4);

describe("transporte: veículos e viagens (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; t: typeof import("@/server/transporte") };
  const pacs: string[] = [];
  const placa = `TST${suf.slice(0, 1)}${"ABCDEFGHIJ"[Number(suf.slice(1, 2))]}${suf.slice(2)}`;
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, t: await import("@/server/transporte") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    for (const n of ["A", "B", "C"]) pacs.push((await cid.criarCidadao(db, ator, { nome: `Viagem ${n} ${suf}`, nascimento: "1970-01-01", sexo: "M" } as never)).id);
  });
  afterAll(async () => {
    // a listagem devolve só as 100 viagens mais recentes por data: o teste não deixa viagens para trás (senão a base acumula e a nova some da lista)
    const { db, pool } = await import("@/db/client");
    const sc = await import("@/db/schema");
    const [v] = await db.select({ id: sc.veiculo.id }).from(sc.veiculo).where(eq(sc.veiculo.placa, placa));
    if (v) await db.update(sc.viagem).set({ excluidoEm: new Date() }).where(eq(sc.viagem.veiculoId, v.id));
    await pool.end();
  });

  it("cadastra veículo, valida placa, recusa duplicada e permissão", async () => {
    const v = await m.t.cadastrarVeiculo(m.db, ator, { placa, modelo: "Van Sprinter", lugares: 2, ano: 2022 } as never);
    expect(v.placa).toBe(placa.toUpperCase());
    await expect(m.t.cadastrarVeiculo(m.db, ator, { placa, modelo: "Outra" } as never)).rejects.toThrow(/Já existe/);
    await expect(m.t.cadastrarVeiculo(m.db, ator, { placa: "12", modelo: "X1" } as never)).rejects.toThrow(/Placa/);
    await expect(m.t.cadastrarVeiculo(m.db, { ...ator, perfil: "RECEPCAO" }, { placa: "ZZZ9Z99", modelo: "Teste" } as never)).rejects.toThrow(/negado/);
  });
  it("registra viagem com passageiros, respeita lotação, datas e veículo inativo", async () => {
    const v = (await m.t.listarVeiculos(m.db, ator)).find((x) => x.placa === placa)!;
    const base = { veiculoId: v.id, localSaida: "Chapadão do Céu", destino: "Goiânia", dataSaida: "2026-12-20" };
    const x = await m.t.registrarViagem(m.db, ator, { ...base, kmSaida: 100, passageiros: [{ cidadaoId: pacs[0] }, { cidadaoId: pacs[1], acompanhante: true }] } as never);
    expect((await m.t.listarViagens(m.db, ator)).find((y) => y.v.id === x.id)?.passageiros).toHaveLength(2);
    await expect(m.t.registrarViagem(m.db, ator, { ...base, passageiros: pacs.map((c) => ({ cidadaoId: c })) } as never)).rejects.toThrow(/2 lugares/);
    await expect(m.t.registrarViagem(m.db, ator, { ...base, dataRetorno: "2026-12-19", passageiros: [] } as never)).rejects.toThrow(/Retorno antes/);
    await expect(m.t.registrarViagem(m.db, ator, { ...base, kmSaida: 10, kmRetorno: 5, passageiros: [] } as never)).rejects.toThrow(/Km/);
    await expect(m.t.registrarViagem(m.db, ator, { ...base, passageiros: [{ cidadaoId: pacs[0] }, { cidadaoId: pacs[0] }] } as never)).rejects.toThrow(/repetido/);
    await m.t.alternarVeiculo(m.db, ator, v.id);
    await expect(m.t.registrarViagem(m.db, ator, { ...base, passageiros: [] } as never)).rejects.toThrow(/inativo/);
  });
});
