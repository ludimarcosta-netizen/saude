import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const suf = String(Date.now()).slice(-6);
const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const diasAtras = (n: number) => new Date(Date.parse(`${hoje}T12:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
const anosAtras = (n: number) => { const d = new Date(`${hoje}T12:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() - n); return d.toISOString().slice(0, 10); };

describe("avisos do paciente (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); a: typeof import("@/server/avisos"); cid: typeof import("@/server/cidadao") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, a: await import("@/server/avisos"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });
  const novo = async (nome: string, nascimento: string, sexo: "F" | "M") => (await m.cid.criarCidadao(m.db, ator, { nome: `${nome} ${suf}`, nascimento, sexo } as never)).id;

  it("citopatológico: só mulher de 25 a 64 anos; some com coleta ou exame nos últimos 3 anos; fora da janela de 3 anos volta", async () => {
    const f40 = await novo("Mulher quarenta", anosAtras(40), "F");
    const tipos = async (id: string) => (await m.a.avisosDoPaciente(m.db, ator, id)).map((x) => x.tipo);
    expect(await tipos(f40)).toContain("CITOPATOLOGICO");
    expect(await tipos(await novo("Mulher vinte", anosAtras(20), "F"))).not.toContain("CITOPATOLOGICO");
    expect(await tipos(await novo("Mulher setenta", anosAtras(70), "F"))).not.toContain("CITOPATOLOGICO");
    expect(await tipos(await novo("Homem quarenta", anosAtras(40), "M"))).not.toContain("CITOPATOLOGICO");
    const lim25 = await novo("Mulher vinte e cinco", anosAtras(25), "F"), lim64 = await novo("Mulher sessenta e quatro", anosAtras(64), "F"), lim65 = await novo("Mulher sessenta e cinco", anosAtras(65), "F");
    expect(await tipos(lim25)).toContain("CITOPATOLOGICO"); expect(await tipos(lim64)).toContain("CITOPATOLOGICO"); expect(await tipos(lim65)).not.toContain("CITOPATOLOGICO");
    const [prod] = await m.db.insert(m.s.producaoAmbulatorial).values({ chave: `AVISO:${suf}:1`, estabelecimentoId: ator.estabelecimentoId, cidadaoId: f40, profissionalId: ator.usuarioId, data: anosAtras(1), procedimento: "0201020033", origem: "TESTE", quantidade: 1, competenciaApresentacao: "202601" } as never).returning();
    expect(await tipos(f40)).not.toContain("CITOPATOLOGICO");
    await m.db.update(m.s.producaoAmbulatorial).set({ data: anosAtras(4) }).where(eq(m.s.producaoAmbulatorial.id, prod.id));
    expect(await tipos(f40)).toContain("CITOPATOLOGICO"); // coleta de 4 anos atrás não vale
    await m.db.update(m.s.producaoAmbulatorial).set({ excluidoEm: new Date() }).where(eq(m.s.producaoAmbulatorial.id, prod.id));
  });

  it("vacina atrasada some quando a dose seguinte é aplicada; dose futura não avisa", async () => {
    const id = await novo("Vacinada", anosAtras(30), "M");
    const dose = (extra: object) => m.db.insert(m.s.vacinacao).values({ cidadaoId: id, estabelecimentoId: ator.estabelecimentoId, imunobiologico: "55", dose: "1", lote: "L", aplicadaEm: anosAtras(1), ...extra } as never).returning();
    const [d1] = await dose({ proximaDose: diasAtras(10) });
    const tipos = async () => (await m.a.avisosDoPaciente(m.db, ator, id)).filter((x) => x.tipo === "VACINA");
    await m.db.update(m.s.vacinacao).set({ proximaDose: "2999-01-01" }).where(eq(m.s.vacinacao.id, d1.id));
    expect(await tipos()).toHaveLength(0);
    await m.db.update(m.s.vacinacao).set({ proximaDose: diasAtras(10) }).where(eq(m.s.vacinacao.id, d1.id)); // há 10 dias: já passou
    const a = await tipos();
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ gravidade: "ALERTA" });
    expect(a[0].texto).toContain("imunobiológico 55");
    await dose({ dose: "2", aplicadaEm: hoje });
    expect(await tipos()).toHaveLength(0);
  });

  it("lista de espera e medidas: avisa quem aguarda e quem está sem peso e altura há mais de um ano; recusa inexistente e sem permissão", async () => {
    const id = await novo("Aguardando", anosAtras(50), "M");
    expect((await m.a.avisosDoPaciente(m.db, ator, id)).find((x) => x.tipo === "MEDIDAS")?.texto).toMatch(/Nenhum peso/);
    await m.db.insert(m.s.triagem).values({ cidadaoId: id, estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, medidaEm: new Date(Date.now() - 400 * 86400000), pesoKg: "80", alturaCm: "175", risco: "NORMAL" } as never);
    expect((await m.a.avisosDoPaciente(m.db, ator, id)).find((x) => x.tipo === "MEDIDAS")?.texto).toMatch(/há mais de 1 ano/);
    await m.db.insert(m.s.triagem).values({ cidadaoId: id, estabelecimentoId: ator.estabelecimentoId, profissionalId: ator.usuarioId, medidaEm: new Date(), pesoKg: "81", alturaCm: "175", risco: "NORMAL" } as never);
    expect((await m.a.avisosDoPaciente(m.db, ator, id)).find((x) => x.tipo === "MEDIDAS")).toBeUndefined();
    await m.db.insert(m.s.listaEspera).values({ cidadaoId: id, estabelecimentoId: ator.estabelecimentoId, tipo: "ENC", situacao: "ESP", cboNome: "Cardiologista", registradoPorId: ator.usuarioId } as never);
    const espera = (await m.a.avisosDoPaciente(m.db, ator, id)).find((x) => x.tipo === "LISTA_ESPERA");
    expect(espera?.texto).toContain("Cardiologista");
    await expect(m.a.avisosDoPaciente(m.db, ator, "a6a6a6a6-a6a6-4a6a-8a6a-a6a6a6a6a6a6")).rejects.toThrow(/não encontrado/);
    await expect(m.a.avisosDoPaciente(m.db, { ...ator, perfil: "RECEPCAO" }, id)).rejects.toThrow(/negado/);
  });
});
