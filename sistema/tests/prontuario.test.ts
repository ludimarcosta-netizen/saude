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

describe("prontuário SOAP (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema"); p: typeof import("@/server/prontuario"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, schema, p: await import("@/server/prontuario"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Prontuario Teste ${suf}`, nascimento: "1975-02-02", sexo: "F", cns: cns("89803" + "33" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("cria rascunho, edita e finaliza; depois fica imutável", async () => {
    const a = await m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, subjetivo: "Cefaleia há 2 dias", cid10: "r51" });
    expect(a.status).toBe("RASCUNHO");
    expect(a.cid10).toBe("R51");
    await expect(m.p.finalizarAtendimento(m.db, ator, a.id)).rejects.toThrow(/obrigatórios/);
    await m.p.salvarRascunho(m.db, ator, a.id, { subjetivo: "Cefaleia", objetivo: "PA 120/80", avaliacao: "Cefaleia tensional", plano: "Analgesia e retorno" });
    const f = await m.p.finalizarAtendimento(m.db, ator, a.id);
    expect(f.status).toBe("FINALIZADO");
    await expect(m.p.salvarRascunho(m.db, ator, a.id, { avaliacao: "alterado" })).rejects.toThrow(/finalizado/);
    await expect(m.p.finalizarAtendimento(m.db, ator, a.id)).rejects.toThrow();
  });
  it("valida CID-10 e bloqueia cidadão inativo", async () => {
    await expect(m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, cid10: "ZZZ" })).rejects.toThrow();
    // campos opcionais vazios do formulário (getAll devolve [""]) não podem virar código 0
    await expect(m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, subjetivo: "x", encaminhamentosOdonto: [""], vigilanciaBucal: [""] } as never)).resolves.toBeTruthy();
  });
  it("leitura do histórico é auditada; recepção não acessa", async () => {
    const h = await m.p.historico(m.db, ator, pac);
    expect(h.length).toBeGreaterThan(0);
    const logs = await m.db.select().from(m.schema.auditLog).where(and(eq(m.schema.auditLog.entidadeId, pac), eq(m.schema.auditLog.acao, "LEITURA")));
    expect(logs.length).toBeGreaterThan(0);
    await expect(m.p.historico(m.db, { ...ator, perfil: "RECEPCAO" }, pac)).rejects.toThrow(/Acesso negado/);
    await expect(m.p.iniciarAtendimento(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac })).rejects.toThrow(/Acesso negado/);
  });
  it("rascunho de um profissional não aparece para outro", async () => {
    const rasc = await m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, subjetivo: "rascunho privado" });
    const outro = { ...ator, usuarioId: "00000000-0000-4000-8000-000000000000" };
    const h = await m.p.historico(m.db, outro, pac);
    expect(h.some((x) => x.a.id === rasc.id)).toBe(false);
  });
  it("finalizar marca agendamento como CONSULTADO", async () => {
    const ag = await import("@/server/agenda");
    const dia = new Date(Date.now() + (30000 + (Math.floor(Date.now() / 1000) % 20000)) * 86400000).toISOString().slice(0, 10); // 1 dia a cada segundo: não repete entre execuções
    await ag.gerarHorarios(m.db, ator, { profissionalId: ator.usuarioId, dia, horaInicio: "08:00", horaFim: "08:20", duracaoMin: 20 });
    const h = (await ag.listarDia(m.db, ator, dia)).find((x) => x.h.profissionalId === ator.usuarioId)!;
    const a = await ag.agendar(m.db, ator, { horarioId: h.h.id, cidadaoId: pac });
    const at = await m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, agendamentoId: a.id, avaliacao: "ok", plano: "ok" });
    await m.p.finalizarAtendimento(m.db, ator, at.id);
    const [r] = await m.db.select().from(m.schema.agendamento).where(eq(m.schema.agendamento.id, a.id));
    expect(r.status).toBe("CONSULTADO");
  });
  it("grava CID principal e adicionais sem repetir, e substitui ao salvar o rascunho", async () => {
    const a = await m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, cid10: "j06.9", cidsAdicionais: "I10, e11 J069" } as never);
    const lista = async () => (await m.db.select().from(m.schema.atendimentoDiagnostico).where(eq(m.schema.atendimentoDiagnostico.atendimentoId, a.id))).map((x) => x.cid10).sort();
    expect(await lista()).toEqual(["E11", "I10", "J069"]);
    await m.p.salvarRascunho(m.db, ator, a.id, { cid10: "J06.9", cidsAdicionais: "" } as never);
    expect(await lista()).toEqual(["J069"]);
    await expect(m.p.iniciarAtendimento(m.db, ator, { cidadaoId: pac, cidsAdicionais: "XYZ" } as never)).rejects.toThrow();
  });
  it("contato e endereço: valida formato, grava, atualiza e limpa", async () => {
    const c = await m.cid.criarCidadao(m.db, ator, { nome: `Contato Teste ${suf}`, nascimento: "1991-01-01", sexo: "M", telefone: "(62) 99999-1234", cep: "75.000-000", uf: "go", email: "A@B.COM" });
    expect([c.telefone, c.cep, c.uf, c.email]).toEqual(["62999991234", "75000000", "GO", "a@b.com"]);
    await expect(m.cid.criarCidadao(m.db, ator, { nome: `Contato Ruim ${suf}`, nascimento: "1991-01-01", sexo: "M", telefone: "123" })).rejects.toThrow();
    await expect(m.cid.criarCidadao(m.db, ator, { nome: `Contato Ruim2 ${suf}`, nascimento: "1991-01-01", sexo: "M", email: "naoeemail" })).rejects.toThrow();
    const a = await m.cid.atualizarContato(m.db, ator, c.id, { logradouro: "Rua A", numero: "10", municipioIbge: "5205471" });
    expect([a.logradouro, a.numero, a.municipioIbge, a.telefone]).toEqual(["Rua A", "10", "5205471", null]); // campo em branco apaga
    await expect(m.cid.atualizarContato(m.db, { ...ator, perfil: "FARMACEUTICO" }, c.id, {})).rejects.toThrow(/Acesso negado/);
  });
});
