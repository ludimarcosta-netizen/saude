import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const t = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((t + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };

describe("bloqueio de cadastro e alergias (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/cidadao"); a: typeof import("@/server/avisos") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/cidadao"), a: await import("@/server/avisos") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    pac = (await m.c.criarCidadao(db, ator, { nome: `Bloqueio Alergia ${suf}`, nascimento: "1985-05-05", sexo: "F", cns: cns("89807" + "94" + suf) } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("bloqueia com tipo e observação (alerta, não impede), altera, libera e audita", async () => {
    expect(await m.a.avisoDeBloqueio(m.db, ator, pac)).toBeNull();
    await expect(m.c.bloquearCidadao(m.db, ator, pac, { tipo: "CADASTRO_INCOMPLETO", observacao: "x" })).rejects.toThrow(/observação do bloqueio/);
    await expect(m.c.bloquearCidadao(m.db, ator, pac, { tipo: "INVENTADO", observacao: "motivo qualquer" })).rejects.toThrow();
    await expect(m.c.bloquearCidadao(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, pac, { tipo: "OBITO", observacao: "motivo qualquer" })).rejects.toThrow(/negado/);
    await m.c.bloquearCidadao(m.db, ator, pac, { tipo: "CADASTRO_INCOMPLETO", observacao: "falta CPF e endereço" });
    expect((await m.a.avisoDeBloqueio(m.db, ator, pac))?.texto).toBe("Cadastro bloqueado (Cadastro incompleto): falta CPF e endereço");
    expect((await m.a.avisosDoPaciente(m.db, ator, pac)).some((x) => x.tipo === "BLOQUEIO" && x.gravidade === "ALERTA")).toBe(true);
    await m.c.bloquearCidadao(m.db, ator, pac, { tipo: "OUTRO_MUNICIPIO", observacao: "mudou para Jataí" }); // altera
    expect((await m.a.avisoDeBloqueio(m.db, { ...ator, perfil: "RECEPCAO" as const }, pac))?.texto).toContain("Outro município"); // a recepção vê (cadastro, não clínico)
    const [c] = await m.db.select({ ativo: m.s.cidadao.ativo }).from(m.s.cidadao).where(eq(m.s.cidadao.id, pac));
    expect(c.ativo).toBe(true); // não inativa: segue podendo agendar
    await m.c.liberarCidadao(m.db, ator, pac);
    expect(await m.a.avisoDeBloqueio(m.db, ator, pac)).toBeNull();
    await expect(m.c.liberarCidadao(m.db, ator, pac)).rejects.toThrow(/não está bloqueado/);
    const log = await m.db.select().from(m.s.auditLog).where(eq(m.s.auditLog.entidadeId, pac));
    expect(log.some((l) => JSON.stringify(l.antes ?? {}).includes("OUTRO_MUNICIPIO"))).toBe(true);
  });

  it("registra alergias (texto livre, em branco limpa) e mostra como alerta no prontuário; exige permissão clínica", async () => {
    await m.c.registrarAlergias(m.db, ator, pac, { medicamentos: " dipirona; penicilina ", alimentos: "", outros: "látex" });
    const avisos = (await m.a.avisosDoPaciente(m.db, ator, pac)).filter((x) => x.tipo === "ALERGIA").map((x) => x.texto);
    expect(avisos).toEqual(["Alergia a medicamentos: dipirona; penicilina", "Outras alergias: látex"]);
    await expect(m.c.registrarAlergias(m.db, { ...ator, perfil: "RECEPCAO" as const }, pac, { medicamentos: "x" })).rejects.toThrow(/negado/);
    await expect(m.c.registrarAlergias(m.db, ator, pac, { medicamentos: "x".repeat(301) })).rejects.toThrow();
    await m.c.registrarAlergias(m.db, ator, pac, {}); // tudo em branco: limpa
    expect((await m.a.avisosDoPaciente(m.db, ator, pac)).filter((x) => x.tipo === "ALERGIA")).toEqual([]);
  });
});
