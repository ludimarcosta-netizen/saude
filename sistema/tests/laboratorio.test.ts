import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const LAB = "0202010015"; // CLEARANCE OSMOLAR (grupo 02.02)

describe("laboratório: pedido, coleta e resultado (PostgreSQL real, SIGTAP real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; l: typeof import("@/server/laboratorio") };
  let pac = ""; let id = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, l: await import("@/server/laboratorio") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await cid.criarCidadao(db, ator, { nome: `Exame ${suf}`, nascimento: "1975-05-05", sexo: "M" } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("pede exame com o nome da SIGTAP e coloca na fila", async () => {
    const e = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    id = e.id;
    expect(e.status).toBe("SOLICITADO");
    expect(e.nomeExame).toBe("CLEARANCE OSMOLAR");
    expect((await m.l.listarExames(m.db, ator, { pendentes: true })).some((x) => x.e.id === id)).toBe(true);
  });

  it("criticidade do pedido (normal, gestante, urgência): padrão normal, valida o valor e põe urgência e gestante primeiro na fila", async () => {
    const cidM = await import("@/server/cidadao");
    const p = (await cidM.criarCidadao(m.db, ator, { nome: `Critic ${suf}`, nascimento: "1992-03-03", sexo: "F" } as never)).id;
    const normal = await m.l.solicitarExame(m.db, ator, { cidadaoId: p, procedimento: "0202010015" } as never);
    const gestante = await m.l.solicitarExame(m.db, ator, { cidadaoId: p, procedimento: "0202010015", criticidade: "GESTANTE" } as never);
    const urgente = await m.l.solicitarExame(m.db, ator, { cidadaoId: p, procedimento: "0202010015", criticidade: "URGENCIA" } as never);
    expect([normal.criticidade, gestante.criticidade, urgente.criticidade]).toEqual(["NORMAL", "GESTANTE", "URGENCIA"]);
    expect((await m.l.solicitarExame(m.db, ator, { cidadaoId: p, procedimento: "0202010015", criticidade: "" } as never)).criticidade).toBe("NORMAL");
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: p, procedimento: "0202010015", criticidade: "MUITO" } as never)).rejects.toThrow();
    const fila = (await m.l.listarExames(m.db, ator, { cidadaoId: p })).map((x) => x.e.criticidade);
    expect(fila.slice(0, 2)).toEqual(["URGENCIA", "GESTANTE"]); // a ordem põe urgência e gestante antes dos normais
    expect(fila.slice(2).every((c) => c === "NORMAL")).toBe(true);
  });
  it("não aceita resultado sem coleta; depois da coleta aceita uma vez só", async () => {
    await expect(m.l.lancarResultado(m.db, ator, id, { resultado: "100" })).rejects.toThrow(/sem coleta/);
    await m.l.registrarColeta(m.db, ator, id);
    await expect(m.l.registrarColeta(m.db, ator, id)).rejects.toThrow(/já coletado/);
    const r = await m.l.lancarResultado(m.db, ator, id, { resultado: "100", unidade: "mL/min", referencia: "90-120", metodo: " AUTOMATIZADO " });
    expect(r.status).toBe("RESULTADO");
    expect(r.metodo).toBe("AUTOMATIZADO"); // sem espaços
    expect((await m.l.laudoParaImpressao(m.db, ator, id)).e.metodo).toBe("AUTOMATIZADO");
    await expect(m.l.lancarResultado(m.db, ator, id, { resultado: "999" })).rejects.toThrow(/já lançado|sem coleta/);
    expect((await m.l.listarExames(m.db, ator, { pendentes: true })).some((x) => x.e.id === id)).toBe(false);
  });

  it("entrega o resultado uma vez, cancela pedido sem resultado e resume o dia", async () => {
    await m.l.entregarResultado(m.db, ator, id);
    await expect(m.l.entregarResultado(m.db, ator, id)).rejects.toThrow(/já entregue/);
    const e2 = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    await m.l.registrarColeta(m.db, ator, e2.id, "SANGUE");
    await expect(m.l.cancelarExame(m.db, ator, e2.id, "x")).rejects.toThrow(/motivo/i);
    const c = await m.l.cancelarExame(m.db, ator, e2.id, "paciente não compareceu");
    expect([c.status, c.material, c.motivoCancelamento]).toEqual(["CANCELADO", "SANGUE", "paciente não compareceu"]);
    await expect(m.l.cancelarExame(m.db, ator, id, "tarde demais")).rejects.toThrow(/já com resultado/);
    await expect(m.l.lancarResultado(m.db, ator, e2.id, { resultado: "1" })).rejects.toThrow();
    const e3 = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const g = (await m.l.exameDoDia(m.db, ator, hoje)).find((x) => x.cidadaoId === pac)!;
    expect([g.total, g.realizados, g.cancelados, g.faltantes]).toEqual([3, 1, 1, 1]);
    expect(e3.status).toBe("SOLICITADO");
    expect((await m.l.listarExames(m.db, ator, { aEntregar: true })).some((x) => x.e.id === id)).toBe(false);
  });

  it("rejeita procedimento fora do grupo laboratorial, inexistente e perfis sem permissão", async () => {
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0301010072" })).rejects.toThrow(/laboratorial/);
    await expect(m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0202999999" })).rejects.toThrow(/SIGTAP/);
    await expect(m.l.solicitarExame(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, procedimento: LAB })).rejects.toThrow(/Acesso negado/);
    await expect(m.l.lancarResultado(m.db, { ...ator, perfil: "MEDICO" }, id, { resultado: "1" })).rejects.toThrow();
  });
  it("requisição lista só pedidos pendentes e laudo só sai com resultado liberado", async () => {
    const novo = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: LAB });
    const req = await m.l.requisicaoParaImpressao(m.db, ator, pac);
    expect(req.itens.some(({ e }) => e.id === novo.id)).toBe(true);
    expect(req.itens.every(({ e }) => e.status === "SOLICITADO" || e.status === "COLETADO")).toBe(true);
    await expect(m.l.laudoParaImpressao(m.db, ator, novo.id)).rejects.toThrow(/sem resultado/);
    const laudo = await m.l.laudoParaImpressao(m.db, ator, id);
    expect([laudo.e.resultado, laudo.liberou !== null]).toEqual(["100", true]);
  });
  it("resultado estruturado: referência por sexo e idade, marca alterado, copia o modelo e só vale com coleta e parâmetro digitável", async () => {
    const sc = await import("@/db/schema");
    const HEMO = "0202020380";
    const linhasModelo = await m.db.insert(sc.labModeloLinha).values([
      { procedimento: HEMO, ordem: 901, campo: "SÉRIE VERMELHA", identacao: 0, digitavel: false, negrito: true },
      { procedimento: HEMO, ordem: 902, campo: "HEMOGLOBINA", identacao: 1, digitavel: true, unidade: "g/dL" },
      { procedimento: HEMO, ordem: 903, campo: "PESQUISA", identacao: 1, digitavel: true },
    ]).returning();
    try {
      const hb = linhasModelo.find((l) => l.ordem === 902)!;
      await m.db.insert(sc.labModeloReferencia).values([
        { linhaId: hb.id, sexo: "F", texto: "12,0 a 16,0 g/dL", minimo: "12", maximo: "16" },
        { linhaId: hb.id, sexo: "M", texto: "13,5 a 17,5 g/dL", minimo: "13.5", maximo: "17.5" },
        { linhaId: hb.id, sexo: "A", idadeMinDias: 0, idadeMaxDias: 1000, texto: "criança 10 a 14", minimo: "10", maximo: "14" },
      ]);
      const [pm] = [await (await import("@/server/cidadao")).criarCidadao(m.db, ator, { nome: `Hemo ${suf}`, nascimento: "1980-01-01", sexo: "M" } as never)];
      const e = await m.l.solicitarExame(m.db, ator, { cidadaoId: pm.id, procedimento: HEMO });
      await m.l.registrarColeta(m.db, ator, e.id);
      await expect(m.l.lancarResultadoEstruturado(m.db, ator, e.id, { linhas: [{ ordem: 901, valor: "x" }] })).rejects.toThrow(/não é um parâmetro/);
      await expect(m.l.lancarResultadoEstruturado(m.db, ator, e.id, { linhas: [{ ordem: 902, valor: "" }] })).rejects.toThrow(/ao menos um parâmetro/);
      await expect(m.l.lancarResultadoEstruturado(m.db, ator, e.id, { linhas: [{ ordem: 902, valor: "1" }, { ordem: 902, valor: "2" }] })).rejects.toThrow(/repetido/);
      await expect(m.l.lancarResultadoEstruturado(m.db, { ...ator, perfil: "RECEPCAO" }, e.id, { linhas: [{ ordem: 902, valor: "1" }] })).rejects.toThrow(/negado/);
      await m.l.lancarResultadoEstruturado(m.db, ator, e.id, { linhas: [{ ordem: 902, valor: "12,8" }, { ordem: 903, valor: "negativa" }], metodo: "LABTEST" });
      expect((await m.l.laudoParaImpressao(m.db, ator, e.id)).e.metodo).toBe("LABTEST");
      const l = await m.l.linhasDoExame(m.db, ator, e.id);
      expect(l.map((x) => [x.ordem, x.campo, x.valor, x.unidade, x.referencia, x.alterado])).toEqual([
        [901, "SÉRIE VERMELHA", null, null, null, null],
        [902, "HEMOGLOBINA", "12,8", "g/dL", "13,5 a 17,5 g/dL", true], // homem: 12,8 abaixo de 13,5
        [903, "PESQUISA", "negativa", null, null, null],
      ]);
      const [ex] = await m.db.select().from(sc.exameLab).where(eq(sc.exameLab.id, e.id));
      expect(ex.status).toBe("RESULTADO");
      expect(ex.resultado).toContain("HEMOGLOBINA: 12,8 g/dL (alterado)");
      await expect(m.l.lancarResultadoEstruturado(m.db, ator, e.id, { linhas: [{ ordem: 902, valor: "14" }] })).rejects.toThrow(/sem coleta|já lançado/);
      // a mulher da mesma idade usa a faixa dela; a criança usa a faixa de ambos por idade
      const modeloF = (await m.l.modelosParaPaciente(m.db, [HEMO], { nascimento: "1990-01-01", sexo: "F" }, "2026-12-12")).get(HEMO)!;
      expect(modeloF.find((x) => x.ordem === 902)).toMatchObject({ referencia: "12,0 a 16,0 g/dL", minimo: 12, maximo: 16 });
      const modeloC = (await m.l.modelosParaPaciente(m.db, [HEMO], { nascimento: "2025-06-01", sexo: "M" }, "2026-12-12")).get(HEMO)!;
      expect(modeloC.find((x) => x.ordem === 902)?.referencia).toBe("13,5 a 17,5 g/dL"); // 559 dias: o sexo vence a faixa "ambos"
      const bebe = (await m.l.modelosParaPaciente(m.db, [HEMO], { nascimento: "2026-12-01", sexo: "M" }, "2026-12-12")).get(HEMO)!;
      expect(bebe.find((x) => x.ordem === 902)?.referencia).toBe("13,5 a 17,5 g/dL");
    } finally {
      await m.db.update(sc.labModeloLinha).set({ excluidoEm: new Date() }).where(eq(sc.labModeloLinha.procedimento, "0202020380"));
    }
  });
  it("sem modelo de laudo o resultado estruturado é recusado; conversão e faixa numérica", async () => {
    const e = await m.l.solicitarExame(m.db, ator, { cidadaoId: pac, procedimento: "0202010279" });
    await m.l.registrarColeta(m.db, ator, e.id);
    await expect(m.l.lancarResultadoEstruturado(m.db, ator, e.id, { linhas: [{ ordem: 1, valor: "50" }] })).rejects.toThrow(/não tem modelo/);
    expect(m.l.numeroPtBr("1.234,5")).toBe(1234.5);
    expect(m.l.numeroPtBr("12,8")).toBe(12.8);
    expect(m.l.numeroPtBr("negativo")).toBeNull();
    expect(m.l.numeroPtBr("12 a 14")).toBeNull();
    expect(m.l.foraDaFaixa("5", 6, 10)).toBe(true);
    expect(m.l.foraDaFaixa("11", 6, 10)).toBe(true);
    expect(m.l.foraDaFaixa("8", 6, 10)).toBe(false);
    expect(m.l.foraDaFaixa("11", 6, null)).toBe(false);
    expect(m.l.foraDaFaixa("abc", 6, 10)).toBeNull();
    expect(m.l.foraDaFaixa("5", null, null)).toBeNull();
  });
});
