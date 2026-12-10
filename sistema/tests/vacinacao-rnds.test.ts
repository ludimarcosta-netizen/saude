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

describe("vacinação: envio real exige todos os dados do documento RIA (sem rede)", () => {
  const modoOriginal = process.env.INTEGRACOES_MODO;
  const solicOriginal = process.env.RNDS_SOLICITANTE;
  let m: { db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema"); vac: typeof import("@/server/vacinacao"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, schema, vac: await import("@/server/vacinacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    const [prof] = await db.insert(schema.usuario).values({ login: `vac-${suf}`, nome: `Prof Vac ${suf}`, senhaHash: "x", cns: cns("89809" + "99" + suf) }).returning(); // sem CBO
    ator.usuarioId = prof.id; ator.estabelecimentoId = a.estabelecimentoId; void u;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Vac Rnds ${suf}`, nascimento: "1990-01-01", sexo: "F", cns: cns("89810" + "10" + suf) } as never)).id;
  });
  afterAll(async () => {
    process.env.INTEGRACOES_MODO = modoOriginal ?? "mock";
    if (solicOriginal === undefined) delete process.env.RNDS_SOLICITANTE; else process.env.RNDS_SOLICITANTE = solicOriginal;
    (await import("@/db/client")).pool.end();
  });

  it("em homologação, dose sem os campos do RIA fica PENDENTE e lista o que falta (nenhuma chamada de rede)", async () => {
    process.env.INTEGRACOES_MODO = "homologacao";
    delete process.env.RNDS_SOLICITANTE;
    const r = await m.vac.registrarVacina(m.db, ator, { cidadaoId: pac, imunobiologico: "55", dose: "1", lote: "L1", aplicadaEm: "2026-12-10" });
    expect(r.envio).toBe("PENDENTE");
    const [env] = await m.db.select().from(m.schema.envioIntegracao).where(eq(m.schema.envioIntegracao.referencia, r.dose.id));
    expect(env.status).toBe("PENDENTE");
    for (const campo of ["fabricante", "validadeLote", "estrategia", "grupoAtendimento", "localAplicacao", "viaAdministracao", "condicaoMaternal", "CBO do profissional", "RNDS_SOLICITANTE"])
      expect(env.erro).toContain(campo);
    expect(env.modo).toBe("homologacao");
  });
  it("campos adicionais são gravados na dose", async () => {
    process.env.INTEGRACOES_MODO = "mock";
    const r = await m.vac.registrarVacina(m.db, ator, { cidadaoId: pac, imunobiologico: "55", dose: "2", lote: "L2", aplicadaEm: "2026-12-10", fabricante: "152", validadeLote: "2027-12-31", estrategia: "1", grupoAtendimento: "000703", localAplicacao: "0", viaAdministracao: "0", condicaoMaternal: "1" });
    expect(r.dose.fabricante).toBe("152");
    expect(r.dose.validadeLote).toBe("2027-12-31");
    expect(r.envio).toBe("ENVIADO"); // mock
  });
});
