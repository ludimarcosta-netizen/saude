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
const hojeBr = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const amanha = new Date(Date.now() - 3 * 3600000 + 86400000).toISOString().slice(0, 10);
const ontem = new Date(Date.now() - 3 * 3600000 - 86400000).toISOString().slice(0, 10);
const PROC = "0204030188", OUTRO = "0204030196";

describe("recepção de serviços (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); r: typeof import("@/server/recepcao"); cid: typeof import("@/server/cidadao") };
  let p1 = "", p2 = "", fila = "", filaLivre = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, r: await import("@/server/recepcao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    p1 = (await m.cid.criarCidadao(db, ator, { nome: `Recepcao Um ${suf}`, nascimento: "1990-03-03", sexo: "F", cns: cns("89860" + "55" + suf) })).id;
    p2 = (await m.cid.criarCidadao(db, ator, { nome: `Recepcao Dois ${suf}`, nascimento: "1991-04-04", sexo: "M", cns: cns("89861" + "55" + suf) })).id;
    for (const [codigo, nome] of [[PROC, "RADIOGRAFIA DE TORAX (PA E PERFIL)"], [OUTRO, "RADIOGRAFIA DE COLUNA"]]) await db.insert(s.sigtapProcedimento).values({ codigo, nome, sexo: "I", valorSa: 0, valorSh: 0, valorSp: 0, competencia: "202601" }).onConflictDoNothing();
    fila = (await m.r.salvarFila(db, ator, { tipo: "PROCEDIMENTO", nome: `Raio X ${suf}`, cor: "#336699", procedimentos: [PROC] })).id;
    filaLivre = (await m.r.salvarFila(db, ator, { tipo: "GERAL", nome: `Servico social ${suf}` })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("fila: nome único por unidade, SIGTAP válido, só quem gere usuários cadastra", async () => {
    await expect(m.r.salvarFila(m.db, ator, { tipo: "GERAL", nome: `RAIO x ${suf}` })).rejects.toThrow(/já existe/i);
    await expect(m.r.salvarFila(m.db, ator, { tipo: "GERAL", nome: `Inválida ${suf}`, procedimentos: ["9999999999"] })).rejects.toThrow(/SIGTAP/);
    await expect(m.r.salvarFila(m.db, { ...ator, perfil: "RECEPCAO" }, { tipo: "GERAL", nome: `Sem permissão ${suf}` })).rejects.toThrow(/Acesso negado/);
  });

  it("fluxo completo: solicitado → agendado → chegada → chamado → atendido, com histórico", async () => {
    const s = await m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: p1, procedimento: PROC, observacao: "pedido médico" });
    expect(s.situacao).toBe("SOLICITADO");
    expect((await m.r.agendar(m.db, ator, s.id, amanha, "08:30")).situacao).toBe("AGENDADO");
    await m.r.agendar(m.db, ator, s.id, amanha, "09:00"); // reagendar
    expect((await m.r.registrarChegada(m.db, ator, s.id)).situacao).toBe("AGUARDANDO");
    await m.r.chamar(m.db, ator, s.id, "Sala 2");
    const painel = await m.r.chamadasRecepcao(m.db, ator);
    expect(painel.some((c) => c.local === "Sala 2" && c.nome.startsWith("Recepcao"))).toBe(true);
    expect(JSON.stringify(painel)).not.toMatch(/cns|cpf|Um \d{6}/i);
    expect((await m.r.concluir(m.db, ator, s.id)).situacao).toBe("ATENDIDO");
    const d = await m.r.detalheSolicitacao(m.db, ator, s.id);
    expect(d!.eventos.map((e) => e.descricao)).toEqual(["SOLICITADO", "AGENDADO", "ALTERADO", "CHEGADA_PACIENTE", "CHAMADO", "REALIZADO"]);
    await expect(m.r.concluir(m.db, ator, s.id)).rejects.toThrow(/Não é possível/);
    await expect(m.r.excluirSolicitacao(m.db, ator, s.id)).rejects.toThrow(/ainda solicitada ou agendada/);
  });

  it("regras de entrada: procedimento da fila, data passada, par data/hora, duplicidade aberta", async () => {
    await expect(m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: p2, procedimento: OUTRO })).rejects.toThrow(/não é atendido pela fila/);
    await expect(m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: p2, agendamentoData: ontem, agendamentoHora: "08:00" })).rejects.toThrow(/anterior a hoje/);
    await expect(m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: p2, agendamentoData: amanha })).rejects.toThrow(/data e a hora/);
    await expect(m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: p2, agendamentoData: amanha, agendamentoHora: "25:00" })).rejects.toThrow(/Hora inválida/);
    const ok = await m.r.registrarSolicitacao(m.db, ator, { filaId: filaLivre, cidadaoId: p2, agendamentoData: hojeBr, agendamentoHora: "10:00" });
    expect(ok.situacao).toBe("AGENDADO"); // já nasce agendada
    await expect(m.r.registrarSolicitacao(m.db, ator, { filaId: filaLivre, cidadaoId: p2 })).rejects.toThrow(/já tem solicitação em aberto/);
    const [x, y] = await Promise.allSettled([1, 2].map(() => m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: p2, procedimento: PROC })));
    expect([x.status, y.status].sort()).toEqual(["fulfilled", "rejected"]); // concorrência: só uma passa
  });

  it("cancelar chegada volta à situação anterior; evasão e encerramento fecham; excluir só se ainda não atendida", async () => {
    const a = await m.r.registrarSolicitacao(m.db, ator, { filaId: filaLivre, cidadaoId: p1 });
    await m.r.registrarChegada(m.db, ator, a.id);
    expect((await m.r.cancelarChegada(m.db, ator, a.id)).situacao).toBe("SOLICITADO");
    await m.r.registrarChegada(m.db, ator, a.id);
    expect((await m.r.registrarEvasao(m.db, ator, a.id)).situacao).toBe("ENCERRADO");
    const b = await m.r.registrarSolicitacao(m.db, ator, { filaId: filaLivre, cidadaoId: p1 });
    await expect(m.r.encerrar(m.db, ator, b.id, "")).rejects.toThrow(/motivo/);
    await expect(m.r.chamar(m.db, ator, b.id, "Sala 1")).rejects.toThrow(/Não é possível/); // só quem chegou é chamado
    await m.r.excluirSolicitacao(m.db, ator, b.id);
    expect(await m.r.detalheSolicitacao(m.db, ator, b.id)).toBeNull();
    await m.r.anotar(m.db, ator, a.id, "ligou para o paciente");
    expect((await m.r.detalheSolicitacao(m.db, ator, a.id))!.eventos.at(-1)!.descricao).toBe("OBSERVACAO");
  });

  it("lista por período, situação e tipo; perfis sem permissão são barrados; fila com solicitação aberta não exclui", async () => {
    const r = await m.r.listarSolicitacoes(m.db, ator, { de: hojeBr, ate: hojeBr, tipo: "GERAL" });
    expect(r.itens.length).toBeGreaterThan(0);
    expect(r.itens.every((i) => i.tipo === "GERAL")).toBe(true);
    expect(r.resumo.reduce((t, x) => t + x.n, 0)).toBe(r.itens.length);
    await expect(m.r.listarSolicitacoes(m.db, ator, { de: "2020-01-01", ate: "2026-12-31" })).rejects.toThrow(/Período máximo/);
    await expect(m.r.registrarSolicitacao(m.db, { ...ator, perfil: "FARMACEUTICO" }, { filaId: fila, cidadaoId: p1 })).rejects.toThrow(/Acesso negado/);
    await expect(m.r.excluirFila(m.db, ator, filaLivre)).rejects.toThrow(/em aberto/);
  });

  it("atendido com procedimento gera produção uma vez, em nome do executor; executor inválido desfaz tudo; sem procedimento não gera", async () => {
    const cont = async (id: string) => (await m.db.select().from(m.s.producaoAmbulatorial).where(eq(m.s.producaoAmbulatorial.chave, `RECEPCAO:${id}`)));
    const c = await m.cid.criarCidadao(m.db, ator, { nome: `Recepcao Tres ${suf}`, nascimento: "1992-05-05", sexo: "F", cns: cns("89862" + "55" + suf) });
    const s1 = await m.r.registrarSolicitacao(m.db, ator, { filaId: fila, cidadaoId: c.id, procedimento: PROC });
    await expect(m.r.concluir(m.db, ator, s1.id, "00000000-0000-4000-8000-000000000000")).rejects.toThrow(/executor/);
    expect((await m.r.detalheSolicitacao(m.db, ator, s1.id))!.s.situacao).toBe("SOLICITADO"); // a falha desfez a mudança
    expect(await cont(s1.id)).toHaveLength(0);
    await m.r.concluir(m.db, ator, s1.id);
    const linhas = await cont(s1.id);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ origem: "RECEPCAO", procedimento: PROC, cidadaoId: c.id, profissionalId: ator.usuarioId, estabelecimentoId: ator.estabelecimentoId });
    await expect(m.r.concluir(m.db, ator, s1.id)).rejects.toThrow(/Não é possível/);
    expect(await cont(s1.id)).toHaveLength(1);
    const s2 = await m.r.registrarSolicitacao(m.db, ator, { filaId: filaLivre, cidadaoId: c.id });
    await m.r.concluir(m.db, ator, s2.id);
    expect(await cont(s2.id)).toHaveLength(0);
    const ex = await m.r.executoresDaUnidade(m.db, ator);
    expect(ex.some((e) => e.id === ator.usuarioId)).toBe(true);
  });
});
