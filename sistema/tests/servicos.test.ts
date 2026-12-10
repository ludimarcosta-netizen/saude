import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";

process.loadEnvFile(".env");

const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

function cnsProv(base13: string): string {
  for (let v = 0; v < 10; v++) {
    const b = base13 + v;
    const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d;
  }
  throw new Error("sem CNS sintético");
}
const sufixo = String(Date.now()).slice(-6);
const cnsPac = cnsProv("89800" + "00" + sufixo);

describe("serviços (PostgreSQL real)", () => {
  let m: {
    db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema");
    cid: typeof import("@/server/cidadao"); vac: typeof import("@/server/vacinacao");
  };
  let pacId = "";

  beforeAll(async () => {
    const { db, pool: _p } = await import("@/db/client");
    void _p;
    const schema = await import("@/db/schema");
    m = { db, schema, cid: await import("@/server/cidadao"), vac: await import("@/server/vacinacao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id;
    ator.estabelecimentoId = a.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("cria cidadão com chave fonética e auditoria", async () => {
    const c = await m.cid.criarCidadao(m.db, ator, { nome: `Maria Conceição Teste${sufixo}`, nascimento: "1990-05-10", sexo: "F", cns: cnsPac, cpf: "", nomeMae: "" });
    pacId = c.id;
    expect(c.chaveFonetica).toContain("MR KNSS");
    const logs = await m.db.select().from(m.schema.auditLog).where(eq(m.schema.auditLog.entidadeId, c.id));
    expect(logs[0].acao).toBe("INCLUSAO");
  });
  it("rejeita CNS inválido, CPF inválido e duplicidade", async () => {
    await expect(m.cid.criarCidadao(m.db, ator, { nome: "Fulano Teste", nascimento: "1990-01-01", sexo: "M", cns: "123" })).rejects.toThrow();
    await expect(m.cid.criarCidadao(m.db, ator, { nome: "Fulano Teste", nascimento: "1990-01-01", sexo: "M", cpf: "11111111111" })).rejects.toThrow();
    await expect(m.cid.criarCidadao(m.db, ator, { nome: "Outro Nome", nascimento: "1990-01-01", sexo: "M", cns: cnsPac })).rejects.toThrow(/Já existe/);
  });
  it("busca fonética acha grafia alternativa", async () => {
    const r = await m.cid.buscarCidadaos(m.db, ator, "Maria Conseissão Teste");
    expect(r.some((x) => x.id === pacId)).toBe(true);
  });
  it("RBAC: recepção não registra vacina nem exclui", async () => {
    const rec = { ...ator, perfil: "RECEPCAO" as const };
    await expect(m.vac.registrarVacina(m.db, rec, { cidadaoId: pacId, imunobiologico: "33", dose: "1", lote: "L1", aplicadaEm: "2026-12-01" })).rejects.toThrow(/Acesso negado/);
    await expect(m.cid.excluirCidadao(m.db, rec, pacId)).rejects.toThrow(/Acesso negado/);
  });
  it("vacina grava dose e envio RNDS (mock) com protocolo", async () => {
    const r = await m.vac.registrarVacina(m.db, ator, { cidadaoId: pacId, imunobiologico: "33", dose: "1", lote: "L1", aplicadaEm: "2026-12-01" });
    expect(r.envio).toBe("ENVIADO");
    const [e] = await m.db.select().from(m.schema.envioIntegracao).where(eq(m.schema.envioIntegracao.referencia, r.dose.id));
    expect(e.sistema).toBe("RNDS");
    expect(e.protocolo).toMatch(/^MOCK-/);
    // regressão: junção text(referencia) x uuid(vacinacao.id) usada na página do paciente
    const j = await m.db.select({ status: m.schema.envioIntegracao.status }).from(m.schema.vacinacao)
      .leftJoin(m.schema.envioIntegracao, sql`${m.schema.envioIntegracao.referencia} = ${m.schema.vacinacao.id}::text`)
      .where(eq(m.schema.vacinacao.id, r.dose.id));
    expect(j[0].status).toBe("ENVIADO");
  });
  it("exclusão lógica bloqueia nova vacina (item 21 do TR)", async () => {
    await m.cid.excluirCidadao(m.db, ator, pacId);
    const [fis] = await m.db.select().from(m.schema.cidadao).where(eq(m.schema.cidadao.id, pacId));
    expect(fis.excluidoEm).not.toBeNull(); // continua no banco
    await expect(m.vac.registrarVacina(m.db, ator, { cidadaoId: pacId, imunobiologico: "33", dose: "2", lote: "L1", aplicadaEm: "2026-12-02" })).rejects.toThrow(/inativo/);
  });
});
