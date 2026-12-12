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

describe("visita domiciliar (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; v: typeof import("@/server/visita"); cid: typeof import("@/server/cidadao") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, v: await import("@/server/visita"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    pac = (await m.cid.criarCidadao(db, ator, { nome: `Visita Teste ${suf}`, nascimento: "1950-06-06", sexo: "M", cns: cns("89807" + "77" + suf) })).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("registra visita com motivos e lista", async () => {
    await m.v.registrarVisita(m.db, ator, { cidadaoId: pac, turno: "1", motivos: ["VISITA_PERIODICA", "ACOMP_HIPERTENSAO", "ACOMP_HIPERTENSAO"] } as never);
    const l = await m.v.visitasDoCidadao(m.db, ator, pac);
    expect(l).toHaveLength(1);
    expect(l[0].motivos.sort()).toEqual(["ACOMP_HIPERTENSAO", "VISITA_PERIODICA"]);
    expect(l[0].desfecho).toBe(1);
  });
  it("guarda hora, imóvel e compartilhada; painel da unidade filtra por período e agente", async () => {
    await m.v.registrarVisita(m.db, ator, { cidadaoId: pac, motivos: ["VISITA_PERIODICA"], horaInicio: "08:30", horaFim: "09:00", riscoDengue: "on", higiene: "RUIM", conservacao: "BOA", compartilhada: "on" } as never);
    await expect(m.v.registrarVisita(m.db, ator, { cidadaoId: pac, motivos: ["VISITA_PERIODICA"], horaInicio: "10:00", horaFim: "09:00" } as never)).rejects.toThrow(/Hora final/);
    const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
    const painel = await m.v.visitasDaUnidade(m.db, ator, { de: hoje, ate: hoje });
    const x = painel.find((l) => l.v.horaInicio === "08:30");
    expect(x && [x.v.riscoDengue, x.v.higiene, x.v.compartilhada, x.v.horaFim]).toEqual([true, "RUIM", true, "09:00"]);
    expect((await m.v.visitasDaUnidade(m.db, ator, { de: hoje, ate: hoje, profissionalId: "00000000-0000-4000-8000-000000000000" })).length).toBe(0);
    await expect(m.v.visitasDaUnidade(m.db, { ...ator, perfil: "RECEPCAO" }, { de: hoje, ate: hoje })).rejects.toThrow(/negado/);
  });
  it("visita ausente dispensa motivo; realizada exige; rejeita motivo desconhecido, data futura e perfil sem permissão", async () => {
    await m.v.registrarVisita(m.db, ator, { cidadaoId: pac, desfecho: "3" } as never);
    await expect(m.v.registrarVisita(m.db, ator, { cidadaoId: pac } as never)).rejects.toThrow();
    await expect(m.v.registrarVisita(m.db, ator, { cidadaoId: pac, motivos: ["INVENTADO"] } as never)).rejects.toThrow();
    await expect(m.v.registrarVisita(m.db, ator, { cidadaoId: pac, motivos: ["OUTROS"], dataVisita: "2999-01-01" } as never)).rejects.toThrow(/futuro/);
    await expect(m.v.registrarVisita(m.db, { ...ator, perfil: "RECEPCAO" }, { cidadaoId: pac, motivos: ["OUTROS"] } as never)).rejects.toThrow(/Acesso negado/);
  });
});
