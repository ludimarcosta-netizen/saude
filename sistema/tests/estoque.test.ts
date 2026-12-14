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
const dias = (n: number) => new Date(Date.now() - 3 * 3600000 + n * 86400000).toISOString().slice(0, 10); // data de Brasília, como o servidor (UTC erra entre 21h e 24h)

describe("estoque e farmácia (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema"); e: typeof import("@/server/estoque"); cid: typeof import("@/server/cidadao") };
  let pac = "", prod = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, schema, e: await import("@/server/estoque"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Estoque Teste ${suf}`, nascimento: "1970-01-01", sexo: "M", cns: cns("89804" + "44" + suf) })).id;
    prod = (await m.e.criarProduto(db, ator, { nome: `Dipirona 500mg ${suf}`, unidade: "CP" })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("entrada soma no mesmo lote e recusa vencido", async () => {
    await m.e.registrarEntrada(m.db, ator, { produtoId: prod, lote: "A1", validade: dias(60), quantidade: 10 });
    const l = await m.e.registrarEntrada(m.db, ator, { produtoId: prod, lote: "A1", validade: dias(60), quantidade: 5 });
    expect(l.quantidade).toBe(15);
    await expect(m.e.registrarEntrada(m.db, ator, { produtoId: prod, lote: "V", validade: dias(-1), quantidade: 5 })).rejects.toThrow(/vencido/);
  });
  it("dispensa pelo lote que vence primeiro (FEFO) e atravessa lotes", async () => {
    await m.e.registrarEntrada(m.db, ator, { produtoId: prod, lote: "B1", validade: dias(10), quantidade: 4 });
    const usados = await m.e.dispensar(m.db, ator, { produtoId: prod, cidadaoId: pac, quantidade: 6 });
    expect(usados).toEqual([{ lote: "B1", quantidade: 4 }, { lote: "A1", quantidade: 2 }]);
  });
  it("valor do estoque: desligado por padrão ignora o custo; ligado guarda, faz média ponderada, soma no saldo e conta lote sem custo", async () => {
    const original = await m.e.valorEstoqueAtivo(m.db, ator);
    const p2 = (await m.e.criarProduto(m.db, ator, { nome: `Custo ${suf}`, unidade: "CP" })).id;
    const lotes = async () => m.db.select().from(m.schema.loteEstoque).where(eq(m.schema.loteEstoque.produtoId, p2));
    const lin = async () => (await m.e.saldo(m.db, ator)).find((x) => x.produtoId === p2)!;
    try {
      await m.e.definirValorEstoque(m.db, ator, false);
      await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "D0", validade: dias(90), quantidade: 5, valorUnitario: "9,99" } as never);
      expect((await lotes())[0].valorUnitario).toBeNull(); // desligado: custo informado não é guardado
      await expect(m.e.definirValorEstoque(m.db, { ...ator, perfil: "FARMACEUTICO" }, true)).rejects.toThrow(/negado/);
      await m.e.definirValorEstoque(m.db, ator, true);
      expect(await m.e.valorEstoqueAtivo(m.db, ator)).toBe(true);
      await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "V1", validade: dias(90), quantidade: 10, valorUnitario: "2,50" } as never); // vírgula
      await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "V1", validade: dias(90), quantidade: 30, valorUnitario: 3.5 } as never); // média: (10*2,5 + 30*3,5)/40 = 3,25
      await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "V1", validade: dias(90), quantidade: 10 } as never); // sem custo: mantém
      const v1 = (await lotes()).find((l) => l.lote === "V1")!;
      expect([v1.quantidade, Number(v1.valorUnitario)]).toEqual([50, 3.25]);
      const x = await lin();
      expect(Number(x.valor)).toBe(162.5); // 50 x 3,25; o lote D0 não tem custo e não entra
      expect(x.lotesSemCusto).toBe(1);
      await expect(m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "V2", validade: dias(90), quantidade: 1, valorUnitario: -1 } as never)).rejects.toThrow(/inválido/);
      const movs = async () => (await m.e.movimentacoes(m.db, ator, { de: dias(0), ate: dias(0), produtoId: p2 }));
      const entradas = (await movs()).filter((x) => x.tipo === "ENTRADA").map((x) => (x.valorUnitario === null ? null : Number(x.valorUnitario))).sort();
      expect(entradas).toEqual([2.5, 3.5, null, null]); // custo informado em cada entrada; D0 (controle desligado) e a entrada sem custo ficam nulos
      await m.e.dispensar(m.db, ator, { produtoId: p2, cidadaoId: pac, quantidade: 8 }); // FEFO: 5 do D0 (sem custo) e 3 do V1 (3,25)
      await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "V1", validade: dias(90), quantidade: 7, valorUnitario: 5 } as never); // o custo do lote muda para (47x3,25 + 7x5)/54
      const saidas = (await movs()).filter((x) => x.tipo === "DISPENSACAO").map((x) => [x.quantidade, x.valorUnitario === null ? null : Number(x.valorUnitario)]).sort();
      expect(saidas).toEqual([[3, 3.25], [5, null]]); // o custo da saída é o da data, não o atual do lote
      expect(Number((await lotes()).find((l) => l.lote === "V1")!.valorUnitario)).toBeCloseTo(3.4769, 4);
      await m.e.definirValorEstoque(m.db, ator, false); // desligar guarda os custos
      expect(Number((await lotes()).find((l) => l.lote === "V1")!.valorUnitario)).toBeCloseTo(3.4769, 4);
      const aud = await m.db.select().from(m.schema.auditLog).where(eq(m.schema.auditLog.entidadeId, ator.estabelecimentoId));
      expect(aud.some((r) => r.entidade === "estabelecimento" && JSON.stringify(r.depois) === JSON.stringify({ valorEstoque: true }))).toBe(true);
    } finally { await m.e.definirValorEstoque(m.db, ator, original); }
  });
  it("estoque insuficiente desfaz tudo (nada é baixado)", async () => {
    const antes = (await m.e.saldo(m.db, ator)).find((x) => x.produtoId === prod)!.total;
    await expect(m.e.dispensar(m.db, ator, { produtoId: prod, cidadaoId: pac, quantidade: antes + 1 })).rejects.toThrow(/insuficiente/);
    expect((await m.e.saldo(m.db, ator)).find((x) => x.produtoId === prod)!.total).toBe(antes);
  });
  it("concorrência: saldo nunca fica negativo", async () => {
    const p2 = (await m.e.criarProduto(m.db, ator, { nome: `Amoxicilina ${suf}`, unidade: "CP" })).id;
    await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "C1", validade: dias(90), quantidade: 10 });
    const r = await Promise.allSettled(Array.from({ length: 5 }, () => m.e.dispensar(m.db, ator, { produtoId: p2, cidadaoId: pac, quantidade: 4 })));
    const ok = r.filter((x) => x.status === "fulfilled").length;
    const saldo = (await m.e.saldo(m.db, ator)).find((x) => x.produtoId === p2)!.total;
    expect(saldo).toBeGreaterThanOrEqual(0);
    expect(saldo).toBe(10 - ok * 4);
    expect(ok).toBeLessThanOrEqual(2);
  });
  it("bloqueia cidadão inativo e perfil sem permissão", async () => {
    const [{ id: inativo }] = [await m.cid.criarCidadao(m.db, ator, { nome: `Inativo Estoque ${suf}`, nascimento: "1960-01-01", sexo: "F", cns: cns("89805" + "55" + suf) })];
    await m.cid.excluirCidadao(m.db, ator, inativo);
    await expect(m.e.dispensar(m.db, ator, { produtoId: prod, cidadaoId: inativo, quantidade: 1 })).rejects.toThrow(/inativo/);
    await expect(m.e.dispensar(m.db, { ...ator, perfil: "RECEPCAO" }, { produtoId: prod, cidadaoId: pac, quantidade: 1 })).rejects.toThrow(/Acesso negado/);
    await expect(m.e.registrarEntrada(m.db, { ...ator, perfil: "MEDICO" }, { produtoId: prod, lote: "Z", validade: dias(30), quantidade: 1 })).rejects.toThrow(/Acesso negado/);
  });
  it("acerta o saldo do lote com motivo, registra a diferença e lista no período", async () => {
    const p2 = (await m.e.criarProduto(m.db, ator, { nome: `Acerto ${suf}`, unidade: "CP" })).id;
    const l = await m.e.registrarEntrada(m.db, ator, { produtoId: p2, lote: "AC1", validade: dias(90), quantidade: 20 });
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: l.id, quantidadeContada: 20, motivo: "INVENTARIO" })).rejects.toThrow(/nada a acertar/);
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: l.id, quantidadeContada: 5, motivo: "ROUBO" })).rejects.toThrow();
    const r = await m.e.acertarEstoque(m.db, ator, { loteId: l.id, quantidadeContada: 17, motivo: "PERDA", observacao: "caixa molhada" });
    expect([r.anterior, r.atual]).toEqual([20, 17]);
    await m.e.acertarEstoque(m.db, ator, { loteId: l.id, quantidadeContada: 18, motivo: "INVENTARIO" });
    const hoje = dias(0);
    const movs = (await m.e.movimentacoes(m.db, ator, { de: hoje, ate: hoje, produtoId: p2 })).map((x) => [x.tipo, x.quantidade, x.motivo]);
    expect(movs).toEqual(expect.arrayContaining([["ENTRADA", 20, null], ["AJUSTE_NEGATIVO", 3, "PERDA: caixa molhada"], ["AJUSTE_POSITIVO", 1, "INVENTARIO"]]));
    expect((await m.e.saldo(m.db, ator)).find((x) => x.produtoId === p2)!.total).toBe(18);
    await expect(m.e.acertarEstoque(m.db, { ...ator, perfil: "MEDICO" }, { loteId: l.id, quantidadeContada: 1, motivo: "PERDA" })).rejects.toThrow(/Acesso negado/);
  });
  it("entrada com tipo e documento fiscal: compra exige nota e fornecedor; os dados ficam na movimentação", async () => {
    const base = { produtoId: prod, lote: `NF${suf}`, validade: dias(90), quantidade: 8 };
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, tipoEntrada: "COMPRA" })).rejects.toThrow(/nota fiscal e fornecedor/);
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, tipoEntrada: "COMPRA", notaFiscalNumero: "123" })).rejects.toThrow(/nota fiscal e fornecedor/);
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, tipoEntrada: "XYZ" as never })).rejects.toThrow();
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, tipoEntrada: "COMPRA", notaFiscalNumero: "123", fornecedor: "Distribuidora X", notaFiscalData: dias(2) })).rejects.toThrow(/futura/);
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, tipoEntrada: "COMPRA", notaFiscalNumero: "123", fornecedor: "Distribuidora X", notaFiscalValor: "-1" })).rejects.toThrow(/Valor da nota/);
    const l = await m.e.registrarEntrada(m.db, ator, { ...base, tipoEntrada: "COMPRA", notaFiscalNumero: " 123 ", notaFiscalSerie: "1", notaFiscalData: dias(-3), notaFiscalValor: "1234.5", fornecedor: "Distribuidora X", empenho: "2026/10", processoLicitatorio: "PP 05/2026", fonteRecurso: "Municipal" });
    const [mv] = await m.db.select().from(m.schema.movimentacaoEstoque).where(eq(m.schema.movimentacaoEstoque.loteId, l.id));
    expect(mv).toMatchObject({ tipo: "ENTRADA", tipoEntrada: "COMPRA", notaFiscalNumero: "123", notaFiscalSerie: "1", notaFiscalValor: "1234.50", fornecedor: "Distribuidora X", empenho: "2026/10", processoLicitatorio: "PP 05/2026", fonteRecurso: "Municipal" });
    // doação não exige nota; e as entradas sem tipo (importações, pedidos entre unidades) continuam valendo
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, lote: `DO${suf}`, tipoEntrada: "DOACAO" })).resolves.toBeTruthy();
    await expect(m.e.registrarEntrada(m.db, ator, { ...base, lote: `SEM${suf}` })).resolves.toBeTruthy();
    const lista = await m.e.movimentacoes(m.db, ator, { de: dias(0), ate: dias(0), produtoId: prod });
    expect(lista.find((x) => x.notaFiscalNumero === "123")).toMatchObject({ tipoEntrada: "COMPRA", fornecedor: "Distribuidora X" });
  });
  it("movimentações podem ser filtradas por paciente (saídas por paciente)", async () => {
    const outro = (await m.cid.criarCidadao(m.db, ator, { nome: `Estoque Outro ${suf}`, nascimento: "1971-02-02", sexo: "F" })).id;
    const p3 = (await m.e.criarProduto(m.db, ator, { nome: `Produto Paciente ${suf}`, unidade: "CP" })).id;
    await m.e.registrarEntrada(m.db, ator, { produtoId: p3, lote: "PP1", validade: dias(200), quantidade: 20 });
    await m.e.dispensar(m.db, ator, { produtoId: p3, cidadaoId: pac, quantidade: 2 });
    await m.e.dispensar(m.db, ator, { produtoId: p3, cidadaoId: outro, quantidade: 3 });
    const doPac = await m.e.movimentacoes(m.db, ator, { de: dias(0), ate: dias(0), produtoId: p3, cidadaoId: pac });
    expect(doPac.map((x) => [x.tipo, x.quantidade]).sort()).toEqual([["DISPENSACAO", 2]]);
    const doOutro = await m.e.movimentacoes(m.db, ator, { de: dias(0), ate: dias(0), produtoId: p3, cidadaoId: outro });
    expect(doOutro.map((x) => x.quantidade)).toEqual([3]);
    expect((await m.e.movimentacoes(m.db, ator, { de: dias(0), ate: dias(0), produtoId: p3 })).length).toBeGreaterThanOrEqual(3); // sem filtro: entrada e as duas saídas
    await expect(m.e.movimentacoes(m.db, ator, { de: dias(0), ate: dias(0), cidadaoId: "nao-uuid" })).rejects.toThrow();
  });
  it("controlado exige o prescritor (ativo); não controlado aceita sem; o prescritor fica na movimentação", async () => {
    const ctrl = (await m.e.criarProduto(m.db, ator, { nome: `Diazepam ${suf}`, unidade: "CP", controlado: true })).id;
    await m.e.registrarEntrada(m.db, ator, { produtoId: ctrl, lote: "D1", validade: dias(120), quantidade: 10 });
    await expect(m.e.dispensar(m.db, ator, { produtoId: ctrl, cidadaoId: pac, quantidade: 1 })).rejects.toThrow(/exige o prescritor/);
    const [inativo] = await m.db.insert(m.schema.usuario).values({ login: `presc-off-${suf}`, nome: `Prescritor Inativo ${suf}`, senhaHash: "x", ativo: false }).returning();
    await expect(m.e.dispensar(m.db, ator, { produtoId: ctrl, cidadaoId: pac, quantidade: 1, prescritorId: inativo.id })).rejects.toThrow(/inexistente ou inativo/);
    await expect(m.e.dispensar(m.db, ator, { produtoId: ctrl, cidadaoId: pac, quantidade: 1, prescritorId: "nao-uuid" })).rejects.toThrow();
    const [presc] = await m.db.insert(m.schema.usuario).values({ login: `presc-${suf}`, nome: `Prescritor ${suf}`, senhaHash: "x" }).returning();
    await m.e.dispensar(m.db, ator, { produtoId: ctrl, cidadaoId: pac, quantidade: 3, prescritorId: presc.id });
    const [mv] = await m.db.select().from(m.schema.movimentacaoEstoque).where(eq(m.schema.movimentacaoEstoque.prescritorId, presc.id));
    expect(mv).toMatchObject({ tipo: "DISPENSACAO", quantidade: 3, cidadaoId: pac });
    expect((await m.e.saldo(m.db, ator)).find((x) => x.produtoId === ctrl)?.total).toBe(7); // as tentativas recusadas não baixaram nada
    await expect(m.e.dispensar(m.db, ator, { produtoId: prod, cidadaoId: pac, quantidade: 1 })).resolves.toBeTruthy(); // não controlado: sem prescritor
  });
  it("produto com classe e concentração: valida a classe no catálogo e o tamanho; o saldo filtra por classe", async () => {
    const cod = `T${suf}`.slice(0, 10);
    await m.db.insert(m.schema.produtoClasse).values({ codigo: cod, nome: `Classe de teste ${suf}`, medicamento: true }).onConflictDoNothing();
    await expect(m.e.criarProduto(m.db, ator, { nome: `Prod classe inválida ${suf}`, unidade: "CP", classeCodigo: "ZZZ-INEXISTENTE" })).rejects.toThrow(/Classe de produto não encontrada/);
    await expect(m.e.criarProduto(m.db, ator, { nome: `Prod concentração longa ${suf}`, unidade: "CP", concentracao: "x".repeat(61) })).rejects.toThrow(/até 60/);
    const p1 = await m.e.criarProduto(m.db, ator, { nome: `Cefalexina Classe ${suf}`, unidade: "CP", classeCodigo: cod, concentracao: " 500 mg " });
    expect(p1).toMatchObject({ classeCodigo: cod, concentracao: "500 mg" });
    const p2 = await m.e.criarProduto(m.db, ator, { nome: `Sem classe ${suf}`, unidade: "UN", classeCodigo: "" as never });
    expect(p2).toMatchObject({ classeCodigo: null, concentracao: null });
    const so = await m.e.saldo(m.db, ator, { classeCodigo: cod });
    expect(so.map((x) => x.produtoId)).toContain(p1.id);
    expect(so.map((x) => x.produtoId)).not.toContain(p2.id);
    expect(so.find((x) => x.produtoId === p1.id)).toMatchObject({ classeCodigo: cod, concentracao: "500 mg" });
    expect((await m.e.saldo(m.db, ator)).map((x) => x.produtoId)).toEqual(expect.arrayContaining([p1.id, p2.id]));
    expect((await m.e.classesDeProduto(m.db, ator)).some((c) => c.codigo === cod && c.medicamento)).toBe(true);
    await expect(m.e.classesDeProduto(m.db, { ...ator, perfil: "RECEPCAO" as const })).rejects.toThrow(/negado/);
  });
  it("acerto: devolução vale como motivo; estorno de controlado só em controlado, só aumentando o saldo e com justificativa", async () => {
    const ctrl = (await m.e.criarProduto(m.db, ator, { nome: `Estorno Ctrl ${suf}`, unidade: "CP", controlado: true })).id;
    const comum = (await m.e.criarProduto(m.db, ator, { nome: `Estorno Comum ${suf}`, unidade: "CP" })).id;
    const lc = await m.e.registrarEntrada(m.db, ator, { produtoId: ctrl, lote: "E1", validade: dias(200), quantidade: 10 });
    const lm = await m.e.registrarEntrada(m.db, ator, { produtoId: comum, lote: "E2", validade: dias(200), quantidade: 10 });
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: lm.id, quantidadeContada: 12, motivo: "ESTORNO_CONTROLADO", observacao: "dispensado por engano" })).rejects.toThrow(/só vale para medicamento controlado/);
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: lc.id, quantidadeContada: 8, motivo: "ESTORNO_CONTROLADO", observacao: "dispensado por engano" })).rejects.toThrow(/aumenta o saldo/);
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: lc.id, quantidadeContada: 12, motivo: "ESTORNO_CONTROLADO" })).rejects.toThrow(/exige a justificativa/);
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: lc.id, quantidadeContada: 12, motivo: "ESTORNO_CONTROLADO", observacao: "abc" })).rejects.toThrow(/exige a justificativa/);
    expect(await m.e.acertarEstoque(m.db, ator, { loteId: lc.id, quantidadeContada: 12, motivo: "ESTORNO_CONTROLADO", observacao: "dispensado por engano" })).toMatchObject({ anterior: 10, atual: 12 });
    expect(await m.e.acertarEstoque(m.db, ator, { loteId: lm.id, quantidadeContada: 9, motivo: "DEVOLUCAO" })).toMatchObject({ anterior: 10, atual: 9 });
    await expect(m.e.acertarEstoque(m.db, ator, { loteId: lm.id, quantidadeContada: 9, motivo: "INVENTARIO" })).rejects.toThrow(/nada a acertar/);
    const [mv] = await m.db.select().from(m.schema.movimentacaoEstoque).where(eq(m.schema.movimentacaoEstoque.loteId, lc.id));
    expect(mv).toBeDefined();
  });
  it("corrige validade e nome do lote sem mexer na quantidade, recusa mudança nula e colisão, e audita o valor anterior", async () => {
    const pr = (await m.e.criarProduto(m.db, ator, { nome: `Correção Lote ${suf}`, unidade: "CP" })).id;
    const a = await m.e.registrarEntrada(m.db, ator, { produtoId: pr, lote: "LA", validade: dias(100), quantidade: 7 });
    const b = await m.e.registrarEntrada(m.db, ator, { produtoId: pr, lote: "LB", validade: dias(100), quantidade: 3 });
    await expect(m.e.corrigirLote(m.db, ator, { loteId: a.id, observacao: "x" } as never)).rejects.toThrow(/motivo da correção/);
    await expect(m.e.corrigirLote(m.db, ator, { loteId: a.id, observacao: "sem mudança" })).rejects.toThrow(/Nada a corrigir/);
    await expect(m.e.corrigirLote(m.db, ator, { loteId: a.id, novoNome: "LA", novaValidade: dias(100), observacao: "igual ao atual" })).rejects.toThrow(/Nada a corrigir/);
    await expect(m.e.corrigirLote(m.db, ator, { loteId: a.id, novoNome: "LB", observacao: "colide com o LB" })).rejects.toThrow(/Já existe outro lote/);
    await expect(m.e.corrigirLote(m.db, ator, { loteId: a.id, novaValidade: "1999-01-01", observacao: "data absurda" })).rejects.toThrow(/Validade inválida/);
    await expect(m.e.corrigirLote(m.db, ator, { loteId: a.id, novoNome: "x".repeat(31), observacao: "nome longo" })).rejects.toThrow(/até 30/);
    await expect(m.e.corrigirLote(m.db, { ...ator, perfil: "MEDICO" as const }, { loteId: a.id, novoNome: "LC", observacao: "sem permissão" })).rejects.toThrow(/negado/);
    const c = await m.e.corrigirLote(m.db, ator, { loteId: a.id, novoNome: "LA-2", novaValidade: dias(150), observacao: "etiqueta errada" });
    expect(c).toMatchObject({ lote: "LA-2", validade: dias(150), quantidade: 7 });
    const log = await m.db.select().from(m.schema.auditLog).where(eq(m.schema.auditLog.entidadeId, a.id));
    expect(log.some((x) => JSON.stringify(x.antes).includes("\"LA\"") && JSON.stringify(x.depois).includes("LA-2"))).toBe(true);
    expect((await m.e.corrigirLote(m.db, ator, { loteId: b.id, novaValidade: dias(100), novoNome: "LB-novo", observacao: "só o nome" })).validade).toBe(dias(100));
  });
});
