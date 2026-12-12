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
