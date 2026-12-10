import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("hospitalar: prescrição e evolução na internação (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; h: typeof import("@/server/hospitalar"); i: typeof import("@/server/internacao") };
  let intId = ""; let itemId = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, h: await import("@/server/hospitalar"), i: await import("@/server/internacao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    const leito = await m.i.criarLeito(db, ator, { codigo: `H-${suf}`, setor: "Clínica Médica" });
    const pac = await cid.criarCidadao(db, ator, { nome: `Hospital ${suf}`, nascimento: "1970-03-03", sexo: "F" } as never);
    intId = (await m.i.internar(db, ator, { cidadaoId: pac.id, leitoId: leito.id, carater: "URGENCIA", cidPrincipal: "J18.9" })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("prescreve, suspende com motivo e não suspende duas vezes", async () => {
    const p = await m.h.prescrever(m.db, ator, intId, { descricao: "Dipirona 500 mg", dose: "1 comprimido", via: "VO", frequencia: "6/6h" });
    itemId = p.id;
    expect(p.status).toBe("ATIVA");
    await expect(m.h.suspender(m.db, ator, itemId, "x")).rejects.toThrow();
    expect((await m.h.suspender(m.db, ator, itemId, "Paciente sem dor")).status).toBe("SUSPENSA");
    await expect(m.h.suspender(m.db, ator, itemId, "Paciente sem dor")).rejects.toThrow(/não encontrado/);
  });

  it("evolução: tipo vem do perfil e aparece no prontuário", async () => {
    const e = await m.h.registrarEvolucao(m.db, ator, intId, { texto: "Paciente estável, afebril, aceitando dieta." });
    expect(e.tipo).toBe("MEDICA");
    const en = await m.h.registrarEvolucao(m.db, { ...ator, perfil: "ENFERMEIRO" }, intId, { texto: "Sinais vitais estáveis, curativo limpo." });
    expect(en.tipo).toBe("ENFERMAGEM");
    const pr = await m.h.prontuarioDaInternacao(m.db, ator, intId);
    expect(pr.evolucoes.length).toBe(2);
    expect(pr.prescricao.length).toBe(1);
  });

  it("administra doses, bloqueia item suspenso e conta no resumo", async () => {
    const ativo = await m.h.prescrever(m.db, ator, intId, { descricao: "Soro fisiológico 0,9%", dose: "500 mL", via: "IV", frequencia: "12/12h" });
    await m.h.administrarDose(m.db, { ...ator, perfil: "ENFERMEIRO" }, ativo.id, "Sem intercorrências");
    await m.h.administrarDose(m.db, ator, ativo.id);
    const r = await m.h.resumoDeDoses(m.db, ator, intId);
    expect(r.get(ativo.id)?.total).toBe(2);
    await expect(m.h.administrarDose(m.db, ator, itemId)).rejects.toThrow(/suspenso/);
    await expect(m.h.administrarDose(m.db, { ...ator, perfil: "RECEPCAO" }, ativo.id)).rejects.toThrow(/Acesso negado/);
  });

  it("enfermeiro não prescreve; internação encerrada não recebe registros; valida entradas", async () => {
    await expect(m.h.prescrever(m.db, { ...ator, perfil: "ENFERMEIRO" }, intId, { descricao: "Dipirona", dose: "1", via: "VO", frequencia: "6/6h" })).rejects.toThrow(/Acesso negado/);
    await expect(m.h.registrarEvolucao(m.db, ator, intId, { texto: "curto" })).rejects.toThrow();
    await m.i.darAlta(m.db, ator, intId, "MELHORADO");
    await expect(m.h.registrarEvolucao(m.db, ator, intId, { texto: "Registro após a alta do paciente." })).rejects.toThrow(/ativa/);
    await expect(m.h.prescrever(m.db, ator, intId, { descricao: "Dipirona", dose: "1", via: "VO", frequencia: "6/6h" })).rejects.toThrow(/ativa/);
    expect((await m.h.prontuarioDaInternacao(m.db, ator, intId)).internacao.status).toBe("ALTA");
  });
});
