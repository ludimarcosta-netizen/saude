import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import { ESQ_CONSUMO_ALIMENTAR, faixaPorIdade, PERGUNTAS, serializarFichaConsumoAlimentar, validarFichaConsumoAlimentar, validarRespostas, type Faixa, type FichaConsumoAlimentar, type RespostaFicha } from "@/lib/integracoes/esus/consumo-alimentar";

process.loadEnvFile(".env");
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const agora = Date.parse("2026-12-12T15:00:00Z");
/** Questionário completo: responde tudo "Não" (1), as refeições com café e almoço e aplica os ajustes; subperguntas só entram quando a origem é "Sim". */
function todas(faixa: Faixa, ajustes: Record<number, number | number[]> = {}): RespostaFicha[] {
  const out: RespostaFicha[] = [];
  const val = (cod: number, padrao: number | number[]) => ajustes[cod] ?? padrao;
  for (const p of PERGUNTAS[faixa]) {
    const v = val(p.codigo, p.multipla ? [0, 2] : 1);
    if (p.seSim !== undefined && out.find((x) => x.pergunta === p.seSim)?.resposta !== 0) continue;
    out.push(Array.isArray(v) ? { pergunta: p.codigo, multipla: v } : { pergunta: p.codigo, resposta: p.seSim !== undefined && !(ajustes[p.codigo] !== undefined) ? p.respostas[0] : v });
  }
  return out;
}
const ficha = (): FichaConsumoAlimentar => ({
  uuidFicha: "11111111-2222-3333-4444-555555555555-0004", tpCdsOrigem: 3, cnsCidadao: cns("7000000000011"),
  headerTransport: { profissionalCNS: cns("7000000000001"), cboCodigo_2002: "225125", cnes: "7743246", dataAtendimento: agora - 1000, codigoIbgeMunicipio: "5205471" },
  dataNascimento: Date.parse("1990-01-01T12:00:00Z"), sexo: 1, localAtendimento: 1, faixa: "MAIOR_2A",
  respostas: todas("MAIOR_2A", { 1: [0, 2, 4], 2: 0, 6: 2 }),
});

describe("ficha de Marcadores de Consumo Alimentar (leiaute e-SUS)", () => {
  it("faixa etária pela idade em meses completos", () => {
    expect(faixaPorIdade("2026-06-12", "2026-12-11")).toBe("MENOR_6M"); // 5 meses e 29 dias
    expect(faixaPorIdade("2026-06-12", "2026-12-12")).toBe("DE_6_A_23M"); // 6 meses
    expect(faixaPorIdade("2024-12-13", "2026-12-12")).toBe("DE_6_A_23M"); // 23 meses e 29 dias
    expect(faixaPorIdade("2024-12-12", "2026-12-12")).toBe("MAIOR_2A"); // 24 meses
    expect(() => faixaPorIdade("2027-01-01", "2026-12-12")).toThrow(/anterior ao nascimento/);
  });
  it("serializa e desserializa nos ids do leiaute (perguntas 9, resposta múltipla 3)", () => {
    const d = desserializar(ESQ_CONSUMO_ALIMENTAR, serializarFichaConsumoAlimentar(ficha(), agora)) as Record<string, unknown>;
    const ps = d.perguntasQuestionarioCriancasComMaisDoisAnos as { pergunta: number | bigint; respostaUnicaEscolha?: number; respostaMultiplaEscolha?: (number | bigint)[] }[];
    expect(ps).toHaveLength(9);
    // valores do Thrift: pergunta 1 (refeições) = 12; refeições café, almoço e jantar = 12, 14 e 16; pergunta 6 (bebidas adoçadas) = 18; "Não sabe" = 3
    expect(Number(ps[1].pergunta)).toBe(12);
    expect(ps[1].respostaMultiplaEscolha?.map(Number)).toEqual([12, 14, 16]);
    expect(Number(ps[6].pergunta)).toBe(18); expect(ps[6].respostaUnicaEscolha).toBe(3);
    expect(d.perguntasQuestionarioCriancasMenoresSeisMeses).toBeUndefined();
  });
  it("recusa pergunta inexistente, resposta fora do domínio, repetição, múltipla vazia ou repetida e ficha sem resposta", () => {
    const e = (r: Parameters<typeof validarRespostas>[1], f: Parameters<typeof validarRespostas>[0] = "MAIOR_2A") => validarRespostas(f, r).join("|");
    expect(e([...todas("MAIOR_2A"), { pergunta: 99, resposta: 0 }])).toMatch(/não existe/);
    expect(e(todas("MAIOR_2A", { 2: 5 }))).toMatch(/fora do domínio/);
    expect(e([...todas("MAIOR_2A"), { pergunta: 2, resposta: 1 }])).toMatch(/mais de uma vez/);
    expect(e(todas("MAIOR_2A", { 1: [] }))).toMatch(/ao menos uma opção/);
    expect(e(todas("MAIOR_2A", { 1: [2, 2] }))).toMatch(/sem repetir/);
    expect(e(todas("MAIOR_2A", { 1: [7] }))).toMatch(/opção válida/);
    expect(e([])).toMatch(/nenhuma pergunta/);
    expect(e(todas("MAIOR_2A").slice(0, 5))).toMatch(/pergunta 5 sem resposta \(o PEC exige todas/); // faltam perguntas
    expect(e(todas("MENOR_6M"), "MENOR_6M")).toBe("");
    expect(e(todas("MAIOR_2A"))).toBe("");
  });
  it("6 a 23 meses: subpergunta só depois de 'Sim' na pergunta que a origina", () => {
    const f = "DE_6_A_23M" as const;
    const base = todas(f); // tudo "Não": nenhuma subpergunta
    expect(validarRespostas(f, base)).toEqual([]);
    expect(validarRespostas(f, [...base, { pergunta: 2, resposta: 3 }]).join()).toMatch(/só se responde quando a pergunta 1 for "Sim"/);
    expect(validarRespostas(f, [...base, { pergunta: 5, resposta: 7 }]).join()).toMatch(/pergunta 3 for "Sim"/);
    expect(validarRespostas(f, base.map((r) => (r.pergunta === 1 ? { ...r, resposta: 0 } : r))).join()).toMatch(/pergunta 2 sem resposta/); // "Sim" na fruta exige a quantidade
    expect(validarRespostas(f, todas(f, { 1: 0, 2: 4, 3: 0, 4: 5, 5: 7 }))).toEqual([]);
    expect(validarRespostas(f, todas(f, { 1: 0, 2: 2, 3: 0, 4: 2, 5: 2 }))).toEqual([]); // "Não sabe" vale nas subperguntas
    expect(PERGUNTAS.DE_6_A_23M).toHaveLength(20); expect(PERGUNTAS.MENOR_6M).toHaveLength(9); expect(PERGUNTAS.MAIOR_2A).toHaveLength(9);
  });
  it("valida cabeçalho, CNS/CPF (um só), sexo e local", () => {
    const f = ficha(); f.cpfCidadao = "52998224725";
    expect(validarFichaConsumoAlimentar(f, agora).join()).toMatch(/não ambos/);
    const g = ficha(); delete g.cnsCidadao; expect(validarFichaConsumoAlimentar(g, agora).join()).toMatch(/informe CNS ou CPF/);
    const h = ficha(); h.sexo = 7; h.localAtendimento = 11; h.headerTransport.cnes = "1"; const eh = validarFichaConsumoAlimentar(h, agora).join();
    expect(eh).toMatch(/sexo/); expect(eh).toMatch(/localAtendimento/); expect(eh).toMatch(/cnes/);
    const cbo = ficha(); cbo.headerTransport.cboCodigo_2002 = "411010"; expect(validarFichaConsumoAlimentar(cbo, agora).join()).toMatch(/CBO 411010 não é aceito pelo PEC/);
    expect(validarFichaConsumoAlimentar(ficha(), agora)).toEqual([]);
  });
});

describe("marcadores de consumo alimentar: cadastro (PostgreSQL real)", () => {
  const suf = String(Date.now()).slice(-6);
  const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/consumo-alimentar"); cid: typeof import("@/server/cidadao") };
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/consumo-alimentar"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("deriva a faixa da idade, valida as respostas, impede duas fichas no mesmo dia e recusa data futura, inativo e sem permissão", async () => {
    const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const adulto = (await m.cid.criarCidadao(m.db, ator, { nome: `Consumo Adulto ${suf}`, nascimento: "1985-05-05", sexo: "F" } as never)).id;
    const respostas = todas("MAIOR_2A", { 2: 0 });
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: adulto, respostas: [{ pergunta: 5, resposta: 9 }] })).rejects.toThrow(/Respostas inválidas/);
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: adulto, respostas: [] })).rejects.toThrow(/nenhuma pergunta/);
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: adulto, data: "2999-01-01", respostas })).rejects.toThrow(/futuro/);
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: adulto, localAtendimento: 11, respostas })).rejects.toThrow(/Local inválido/);
    await expect(m.c.registrarConsumoAlimentar(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: adulto, respostas })).rejects.toThrow(/negado/);
    const x = await m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: adulto, respostas });
    expect(x).toMatchObject({ faixa: "MAIOR_2A", data: hoje, localAtendimento: 1 });
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: adulto, respostas })).rejects.toThrow(/Já existe/);
    expect((await m.c.consumoAlimentarDoCidadao(m.db, ator, adulto)).map((r) => r.id)).toEqual([x.id]);
    // bebê de 3 meses: faixa menor de 6 meses; as perguntas do adulto não valem para ele
    const d = new Date(`${hoje}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 3);
    const bebe = (await m.cid.criarCidadao(m.db, ator, { nome: `Consumo Bebe ${suf}`, nascimento: d.toISOString().slice(0, 10), sexo: "M" } as never)).id;
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: bebe, respostas: [{ pergunta: 9, resposta: 0 }] })).rejects.toThrow(/não existe na faixa/);
    expect((await m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: bebe, respostas: todas("MENOR_6M") })).faixa).toBe("MENOR_6M");
    const [inativo] = await m.db.insert(m.s.cidadao).values({ nome: `Consumo Inativo ${suf}`, chaveFonetica: "CI", nascimento: "1980-01-01", sexo: "M", ativo: false }).returning();
    await expect(m.c.registrarConsumoAlimentar(m.db, ator, { cidadaoId: inativo.id, respostas })).rejects.toThrow(/inativo/);
  });
});
