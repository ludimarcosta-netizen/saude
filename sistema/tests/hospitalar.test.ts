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

  it("tipo do item: medicamento (padrão) exige dose e via; cuidado não; prescrição de alta não se administra", async () => {
    const med = await m.h.prescrever(m.db, ator, intId, { descricao: "Ondansetrona 4 mg", dose: "1 amp", via: "IV", frequencia: "8/8h" });
    expect([med.tipo, med.dose, med.via]).toEqual(["MEDICAMENTO", "1 amp", "IV"]);
    await expect(m.h.prescrever(m.db, ator, intId, { descricao: "Ondansetrona 4 mg", frequencia: "8/8h" } as never)).rejects.toThrow(/Informe a dose/);
    const cuidado = await m.h.prescrever(m.db, ator, intId, { tipo: "CUIDADO", descricao: "Aferir PA em 60 minutos", frequencia: "1/1h" } as never);
    expect([cuidado.tipo, cuidado.dose, cuidado.via]).toEqual(["CUIDADO", "—", "—"]);
    await m.h.administrarDose(m.db, { ...ator, perfil: "ENFERMEIRO" }, cuidado.id, "PA 120/80"); // o cuidado se registra como feito
    const alta = await m.h.prescrever(m.db, ator, intId, { tipo: "ALTA", descricao: "Dipirona 500 mg", dose: "1 comprimido", via: "VO", frequencia: "6/6h se dor" } as never);
    expect(alta.tipo).toBe("ALTA");
    await expect(m.h.administrarDose(m.db, { ...ator, perfil: "ENFERMEIRO" }, alta.id)).rejects.toThrow(/Prescrição de alta é para casa/);
    await expect(m.h.prescrever(m.db, ator, intId, { tipo: "ALTA", descricao: "Dipirona 500 mg", frequencia: "6/6h" } as never)).rejects.toThrow(/Informe a dose/);
    await expect(m.h.prescrever(m.db, ator, intId, { tipo: "OUTRO", descricao: "Algo qualquer", frequencia: "1/1h" } as never)).rejects.toThrow();
    const tipos = (await m.h.prontuarioDaInternacao(m.db, ator, intId)).prescricao.map((x) => x.tipo);
    expect(tipos).toEqual(expect.arrayContaining(["MEDICAMENTO", "CUIDADO", "ALTA"]));
  });
  it("receita de alta: só os itens de alta ativos viram receita do paciente; sem item de alta, erro; outro perfil e outra unidade recusados", async () => {
    const extra = await m.h.prescrever(m.db, ator, intId, { tipo: "ALTA", descricao: "Amoxicilina 500 mg", dose: "1 cápsula", via: "VO", frequencia: "8/8h por 7 dias" } as never);
    await m.h.suspender(m.db, ator, extra.id, "Trocado por outro antibiótico"); // suspenso não entra
    const r = await m.h.receitaDeAlta(m.db, ator, intId);
    const { receitaItem } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const itens = await m.db.select().from(receitaItem).where(eq(receitaItem.receitaId, r.id));
    expect(itens.map((x) => x.medicamento)).toEqual(["Dipirona 500 mg"]); // sem medicamento do hospital, cuidado nem suspenso
    expect(itens[0].posologia).toBe("1 comprimido, VO, 6/6h se dor");
    expect(r.cidadaoId).toBeTruthy();
    await expect(m.h.receitaDeAlta(m.db, { ...ator, perfil: "ENFERMEIRO" }, intId)).rejects.toThrow(/Acesso negado/);
    await expect(m.h.receitaDeAlta(m.db, { ...ator, estabelecimentoId: crypto.randomUUID() }, intId)).rejects.toThrow(/não encontrada/);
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
