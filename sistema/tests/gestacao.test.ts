import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";

process.loadEnvFile(".env");
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const dias = (n: number) => new Date(Date.now() - 3 * 3600000 - n * 86400000).toISOString().slice(0, 10);

describe("pré-natal: gestação e painel (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; g: typeof import("@/server/gestacao"); cid: typeof import("@/server/cidadao"); s: typeof import("@/db/schema") };
  let mulher = "", homem = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, g: await import("@/server/gestacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    mulher = (await m.cid.criarCidadao(db, ator, { nome: `Gestante ${suf}`, nascimento: "2000-03-03", sexo: "F", cns: cns("89806" + "33" + suf) })).id;
    homem = (await m.cid.criarCidadao(db, ator, { nome: `Homem ${suf}`, nascimento: "1990-03-03", sexo: "M", cns: cns("89806" + "34" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra com DPP = DUM + 280 dias, uma ativa por paciente, e valida DUM e sexo", async () => {
    const dum = dias(70);
    const g = await m.g.registrarGestacao(m.db, ator, { cidadaoId: mulher, dum, risco: "ALTO", gestacoesPrevias: "1", cesareas: "1" } as never);
    expect([g.status, g.risco, g.gestacoesPrevias, g.cesareas]).toEqual(["ATIVA", "ALTO", 1, 1]);
    expect(g.dpp).toBe(new Date(new Date(`${dum}T12:00:00Z`).getTime() + 280 * 86400000).toISOString().slice(0, 10));
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: mulher, dum: dias(10) } as never)).rejects.toThrow(/já tem uma gestação ativa/);
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: homem, dum: dias(10) } as never)).rejects.toThrow(/sexo feminino/);
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: mulher, dum: dias(-5) } as never)).rejects.toThrow(/futuro/);
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: mulher, dum: dias(400) } as never)).rejects.toThrow(/300 dias/);
    await expect(m.g.registrarGestacao(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: mulher, dum: dias(10) } as never)).rejects.toThrow(/negado/);
  });
  it("consulta de pré-natal: grava edema, altura uterina, BCF, movimento fetal e vacinação; valida limites, datas, unidade e permissão", async () => {
    const [g] = await m.db.select().from(m.s.gestacao).where(eq(m.s.gestacao.cidadaoId, mulher));
    const c = await m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, data: dias(7), edema: "1", alturaUterinaCm: "12,5", bcf: "142", movimentoFetal: "S", vacinaEmDia: "N" } as never);
    expect([c.edema, c.alturaUterinaCm, c.bcf, c.movimentoFetal, c.vacinaEmDia, c.data]).toEqual([1, "12.5", 142, true, false, dias(7)]);
    const c2 = await m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, bcf: 150 } as never); // só um dado, data = hoje
    expect([c2.bcf, c2.edema, c2.movimentoFetal]).toEqual([150, null, null]);
    expect((await m.g.consultasPreNatal(m.db, ator, g.id)).map((x) => x.bcf)).toEqual([150, 142]); // mais recente primeiro
    const antes = (await m.g.painelPreNatal(m.db, ator)).linhas.find((x) => x.cidadaoId === mulher)!.consultas;
    await m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, data: dias(7), bcf: 141 } as never); // mesmo dia da primeira: não conta duas vezes
    expect((await m.g.painelPreNatal(m.db, ator)).linhas.find((x) => x.cidadaoId === mulher)!.consultas).toBe(antes);
    expect((await m.g.consultasPreNatal(m.db, ator, g.id)).map((x) => x.bcf)).toEqual([150, 141, 142]); // no mesmo dia, a criada por último vem antes
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id } as never)).rejects.toThrow(/ao menos um dado/);
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, bcf: 30 } as never)).rejects.toThrow(/BCF/);
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, edema: 4 } as never)).rejects.toThrow(/Edema/);
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, alturaUterinaCm: 80 } as never)).rejects.toThrow(/Altura uterina/);
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, bcf: 140, data: dias(-3) } as never)).rejects.toThrow(/futuro/);
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, bcf: 140, data: dias(200) } as never)).rejects.toThrow(/anterior à DUM/);
    await expect(m.g.registrarConsultaPreNatal(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, { gestacaoId: g.id, bcf: 140 } as never)).rejects.toThrow(/não encontrada/);
    await expect(m.g.registrarConsultaPreNatal(m.db, { ...ator, perfil: "RECEPCAO" }, { gestacaoId: g.id, bcf: 140 } as never)).rejects.toThrow(/negado/);
  });
  it("risco por consulta: guarda o risco vigente; informar outro atualiza a gestação com auditoria; o risco sozinho vale; inválido recusa", async () => {
    const [g] = await m.db.select().from(m.s.gestacao).where(eq(m.s.gestacao.cidadaoId, mulher));
    const risco = async () => (await m.db.select().from(m.s.gestacao).where(eq(m.s.gestacao.id, g.id)))[0].risco;
    const inicial = await risco();
    const novo = inicial === "ALTO" ? "INTERMEDIARIO" : "ALTO"; // sempre diferente do atual
    const c1 = await m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, bcf: 138 } as never); // sem informar: o da gestação
    expect(c1.risco).toBe(inicial);
    const c2 = await m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, risco: novo } as never); // só o risco já é um registro válido
    expect([c2.risco, await risco()]).toEqual([novo, novo]);
    const c3 = await m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, bcf: 140 } as never); // não informa: mantém o risco da gestação
    expect(c3.risco).toBe(novo);
    const aud = await m.db.select().from(m.s.auditLog).where(and(eq(m.s.auditLog.entidade, "gestacao"), eq(m.s.auditLog.entidadeId, g.id), eq(m.s.auditLog.acao, "ALTERACAO")));
    expect(aud.some((x) => JSON.stringify(x.depois) === JSON.stringify({ risco: novo, origem: "CONSULTA_PRE_NATAL" }))).toBe(true);
    await expect(m.g.registrarConsultaPreNatal(m.db, ator, { gestacaoId: g.id, risco: "MEDIO" } as never)).rejects.toThrow();
    await m.g.alterarRisco(m.db, ator, g.id, inicial); // devolve o risco original: os testes seguintes não dependem deste
    expect(await risco()).toBe(inicial);
  });
  it("gestação guarda planejamento, tipo de gravidez e o histórico obstétrico completo", async () => {
    const m2 = (await m.cid.criarCidadao(m.db, ator, { nome: `Gestante Hist ${suf}`, nascimento: "1995-04-04", sexo: "F", cns: cns("89806" + "71" + suf) })).id;
    const g = await m.g.registrarGestacao(m.db, ator, { cidadaoId: m2, dum: dias(30), gravidezPlanejada: "S", tipoGravidez: "GEMELAR", nascidosVivos: "2", nascidosMortos: "1", vivem: "2", rnMaior4500: "1", mortosPrimeiraSemana: "0", mortosAposPrimeiraSemana: "1", partosDomiciliares: "1", desfechoMenosUmAno: "N" } as never);
    expect([g.gravidezPlanejada, g.tipoGravidez, g.nascidosVivos, g.nascidosMortos, g.vivem, g.rnMaior4500, g.mortosAposPrimeiraSemana, g.partosDomiciliares, g.desfechoMenosUmAno]).toEqual([true, "GEMELAR", 2, 1, 2, 1, 1, 1, false]);
    const m3 = (await m.cid.criarCidadao(m.db, ator, { nome: `Gestante Sem ${suf}`, nascimento: "1996-04-04", sexo: "F", cns: cns("89806" + "72" + suf) })).id;
    const g3 = await m.g.registrarGestacao(m.db, ator, { cidadaoId: m3, dum: dias(30) } as never);
    expect([g3.gravidezPlanejada, g3.tipoGravidez, g3.nascidosVivos, g3.desfechoMenosUmAno]).toEqual([null, null, 0, null]); // não informado
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: (await m.cid.criarCidadao(m.db, ator, { nome: `Gestante Inv ${suf}`, nascimento: "1997-04-04", sexo: "F", cns: cns("89806" + "73" + suf) })).id, dum: dias(30), tipoGravidez: "QUADRUPLA" } as never)).rejects.toThrow();
  });
  it("painel conta ativas, risco, consulta no 1º trimestre e faixa etária", async () => {
    // consulta finalizada 60 dias atrás: dentro das 13 semanas e 6 dias da DUM (70 dias atrás)
    await m.db.insert(m.s.atendimento).values({ cidadaoId: mulher, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId, status: "FINALIZADO", finalizadoEm: new Date(Date.now() - 60 * 86400000), avaliacao: "x", plano: "y" } as never);
    const p = await m.g.painelPreNatal(m.db, ator);
    const l = p.linhas.find((x) => x.cidadaoId === mulher)!;
    expect([l.risco, l.primeiroTrimestre, l.consultas >= 1, l.semanas, l.idade >= 20]).toEqual(["ALTO", true, true, 10, true]);
    expect(p.ativas).toBeGreaterThanOrEqual(1);
    expect(p.risco.ALTO).toBeGreaterThanOrEqual(1);
    expect(p.faixas.reduce((a, f) => a + f.n, 0)).toBe(p.ativas);
  });
  it("guarda antecedentes, fatores de risco e dados do parto", async () => {
    const m2 = await m.cid.criarCidadao(m.db, ator, { nome: `Gestante B ${suf}`, nascimento: "1995-03-03", sexo: "F", cns: cns("89806" + "35" + suf) });
    const g = await m.g.registrarGestacao(m.db, ator, { cidadaoId: m2.id, dum: dias(40), antecedentes: ["DIABETES"], fatoresRisco: ["HIV", "CIGARRO"] } as never);
    expect([g.antecedentes, g.fatoresRisco]).toEqual([["DIABETES"], ["HIV", "CIGARRO"]]);
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: m2.id, dum: dias(40), fatoresRisco: ["XYZ"] } as never)).rejects.toThrow();
    await m.g.encerrarGestacao(m.db, ator, g.id, { desfecho: "PARTO_VAGINAL", localParto: "HOSPITAL", intercorrencias: ["FEBRE"] });
    const [r] = await m.g.gestacoesDoCidadao(m.db, ator, m2.id);
    expect([r.localParto, r.intercorrenciasParto]).toEqual(["HOSPITAL", ["FEBRE"]]);
  });
  it("altera o risco, encerra com desfecho e libera nova gestação", async () => {
    const p = await m.g.painelPreNatal(m.db, ator);
    const id = p.linhas.find((x) => x.cidadaoId === mulher)!.id;
    await m.g.alterarRisco(m.db, ator, id, "INTERMEDIARIO");
    await expect(m.g.alterarRisco(m.db, ator, id, "ROXO")).rejects.toThrow();
    await expect(m.g.encerrarGestacao(m.db, ator, id, { desfecho: "PARTO_VAGINAL", data: dias(100) })).rejects.toThrow(/antes da DUM/);
    await m.g.encerrarGestacao(m.db, ator, id, { desfecho: "PARTO_CESAREO" });
    await expect(m.g.encerrarGestacao(m.db, ator, id, { desfecho: "ABORTO" })).rejects.toThrow(/ativa não encontrada/);
    const hist = await m.g.gestacoesDoCidadao(m.db, ator, mulher);
    expect([hist[0].status, hist[0].desfecho, hist[0].risco]).toEqual(["FINALIZADA", "PARTO_CESAREO", "INTERMEDIARIO"]);
    await expect(m.g.registrarGestacao(m.db, ator, { cidadaoId: mulher, dum: dias(5) } as never)).resolves.toBeTruthy();
  });
});
