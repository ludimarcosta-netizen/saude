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

describe("impressão do prontuário com justificativa (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; p: typeof import("@/server/prontuario-impressao"); s: typeof import("@/db/schema") };
  let a = "", b = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, p: await import("@/server/prontuario-impressao"), s };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    a = (await cid.criarCidadao(db, ator, { nome: `Impressão A ${suf}`, nascimento: "1970-01-01", sexo: "F", cns: cns("89818" + "55" + suf) })).id;
    b = (await cid.criarCidadao(db, ator, { nome: `Impressão B ${suf}`, nascimento: "1971-02-02", sexo: "M", cns: cns("89819" + "55" + suf) })).id;
    const base = { cidadaoId: a, profissionalId: u.id, estabelecimentoId: ator.estabelecimentoId };
    await db.insert(s.atendimento).values([{ ...base, subjetivo: "Queixa finalizada", status: "FINALIZADO" }, { ...base, subjetivo: "Rascunho não sai", status: "RASCUNHO" }]);
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("exige justificativa e imprime só os atendimentos finalizados", async () => {
    await expect(m.p.solicitarImpressaoProntuario(m.db, ator, a, "  ")).rejects.toThrow(/justificativa/i);
    const prot = await m.p.solicitarImpressaoProntuario(m.db, ator, a, "Solicitação do paciente");
    const x = await m.p.prontuarioParaImpressao(m.db, ator, a, prot);
    expect(x.itens.map((i) => i.a.subjetivo)).toEqual(["Queixa finalizada"]);
    expect(x.justificativa).toBe("Solicitação do paciente");
    const h = await m.db.select().from(m.s.auditLog).where(eq(m.s.auditLog.id, prot));
    expect(h[0].entidade).toBe("prontuario_impressao");
  });
  it("recusa protocolo de outro paciente, de outro usuário, expirado, inexistente e perfil sem acesso", async () => {
    const prot = await m.p.solicitarImpressaoProntuario(m.db, ator, a, "Auditoria interna");
    await expect(m.p.prontuarioParaImpressao(m.db, ator, b, prot)).rejects.toThrow(/não autorizada/);
    await expect(m.p.prontuarioParaImpressao(m.db, { ...ator, usuarioId: crypto.randomUUID() }, a, prot)).rejects.toThrow(/não autorizada/);
    await expect(m.p.prontuarioParaImpressao(m.db, ator, a, crypto.randomUUID())).rejects.toThrow(/não autorizada/);
    await m.db.update(m.s.auditLog).set({ em: new Date(Date.now() - 16 * 60000) }).where(eq(m.s.auditLog.id, prot));
    await expect(m.p.prontuarioParaImpressao(m.db, ator, a, prot)).rejects.toThrow(/expirada/);
    await expect(m.p.solicitarImpressaoProntuario(m.db, { ...ator, perfil: "FATURAMENTO" }, a, "sem acesso")).rejects.toThrow(/negado/);
  });
});
