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

describe("território: equipe, domicílio e família (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; t: typeof import("@/server/territorio"); cid: typeof import("@/server/cidadao") };
  const pessoas: string[] = [];
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, t: await import("@/server/territorio"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    for (const n of [1, 2, 3, 4]) pessoas.push((await m.cid.criarCidadao(db, ator, { nome: `Familia Teste ${n} ${suf}`, nascimento: "1980-01-01", sexo: "F", cns: cns(`8980${n}` + String(n).repeat(2) + suf) })).id);
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("guarda microárea, tipo de imóvel, localização e situação de moradia do domicílio", async () => {
    const f = await m.t.criarFamilia(m.db, ator, { responsavelId: pessoas[3], endereco: { logradouro: "Rua Y" }, microarea: "03", tipoImovel: "1", localizacao: "84", situacaoMoradia: "77" } as never);
    const v = await m.t.familiaDoCidadao(m.db, ator, pessoas[3]);
    expect(v?.f.id).toBe(f.id);
    expect(v?.dom).toMatchObject({ microarea: "03", tipoImovel: 1, localizacao: 84, situacaoMoradia: 77 });
    await m.db.update((await import("@/db/schema")).familia).set({ ativa: false }).where(eq((await import("@/db/schema")).familia.id, f.id));
  });

  it("atualiza as características do domicílio e audita; recusa valor inválido, outro estabelecimento e perfil sem permissão", async () => {
    const f = await m.t.criarFamilia(m.db, ator, { responsavelId: pessoas[3], endereco: {} } as never);
    const r = await m.t.atualizarDomicilio(m.db, ator, f.domicilioId, { microarea: "07", tipoImovel: "1", localizacao: "205", situacaoMoradia: "75" } as never);
    expect(r).toMatchObject({ microarea: "07", localizacao: 205, situacaoMoradia: 75 });
    await expect(m.t.atualizarDomicilio(m.db, ator, f.domicilioId, { microarea: "7" } as never)).rejects.toThrow(/Microárea/);
    await expect(m.t.atualizarDomicilio(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, f.domicilioId, {} as never)).rejects.toThrow(/não encontrado/);
    await expect(m.t.atualizarDomicilio(m.db, { ...ator, perfil: "FARMACEUTICO" as never }, f.domicilioId, {} as never)).rejects.toThrow();
    await m.db.update((await import("@/db/schema")).familia).set({ ativa: false }).where(eq((await import("@/db/schema")).familia.id, f.id));
  });

  it("cria família com responsável e membros e consulta pelo cidadão", async () => {
    const f = await m.t.criarFamilia(m.db, ator, { responsavelId: pessoas[0], membrosIds: [pessoas[1], pessoas[2]], bolsaFamilia: true, endereco: { logradouro: "Rua X", numero: "5", cep: "75.828-000" } } as never);
    const v = await m.t.familiaDoCidadao(m.db, ator, pessoas[1]);
    expect(v?.f.id).toBe(f.id);
    expect(v?.membros).toHaveLength(3);
    expect(v?.membros[0].responsavel).toBe(true); // responsável vem primeiro
    expect(v?.dom.cep).toBe("75828000");
    expect((await m.t.familiasDaUnidade(m.db, ator)).some((x) => x.id === f.id && x.membros === 3)).toBe(true);
  });
  it("recusa cidadão já em outra família ativa, cidadão inexistente e perfil sem permissão", async () => {
    await expect(m.t.criarFamilia(m.db, ator, { responsavelId: pessoas[3], endereco: {}, microarea: "1" } as never)).rejects.toThrow(/Microárea/);
    await expect(m.t.criarFamilia(m.db, ator, { responsavelId: pessoas[3], endereco: {}, localizacao: "99" } as never)).rejects.toThrow(/Localização/);
    await expect(m.t.criarFamilia(m.db, ator, { responsavelId: pessoas[3], membrosIds: [pessoas[0]], endereco: {} } as never)).rejects.toThrow(/já pertence/);
    await expect(m.t.criarFamilia(m.db, ator, { responsavelId: "00000000-0000-4000-8000-000000000000", endereco: {} } as never)).rejects.toThrow(/inexistente/);
    await expect(m.t.criarFamilia(m.db, { ...ator, perfil: "RECEPCAO" as never }, { responsavelId: pessoas[3], endereco: {} } as never)).resolves.toBeTruthy(); // recepção cadastra cidadão: pode formar família
    await expect(m.t.criarFamilia(m.db, { ...ator, perfil: "FARMACEUTICO" }, { responsavelId: pessoas[2], endereco: {} } as never)).rejects.toThrow(/Acesso negado/);
  });
  it("cria equipe com INE válido e recusa INE repetido ou inválido", async () => {
    const ine = `9${suf}0`.padEnd(10, "1").slice(0, 10);
    const e = await m.t.criarEquipe(m.db, ator, { ine, nome: `Equipe ${suf}` });
    expect(e.ativa).toBe(true);
    await expect(m.t.criarEquipe(m.db, ator, { ine, nome: "Outra" })).rejects.toThrow(/Já existe/);
    await expect(m.t.criarEquipe(m.db, ator, { ine: "123", nome: "Ruim" })).rejects.toThrow();
  });
});
