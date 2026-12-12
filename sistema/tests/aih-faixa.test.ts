import { describe, expect, it } from "vitest";
import { dvAih, numeroAihValido } from "@/server/aih";

describe("numeração de AIH", () => {
  it("o dígito verificador gerado passa na regra confirmada pelo SISAIH01 (módulo 11, 10 vira 0)", () => {
    for (let seq = 1; seq <= 300; seq++) {
      const doze = "52261" + String(seq).padStart(7, "0");
      expect(numeroAihValido(doze + dvAih(doze))).toBe(true);
    }
  });
  it("prefixo com tipo 0 nunca é válido", () => {
    const doze = "522601000001";
    expect(numeroAihValido(doze + dvAih(doze))).toBe(false);
  });
});

process.loadEnvFile(".env");
describe("faixa de numeração (PostgreSQL real)", () => {
  it("reserva números sequenciais e válidos, sem repetir sob concorrência, e erra quando esgota", async () => {
    const { db, pool } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const aihM = await import("@/server/aih");
    const { eq } = await import("drizzle-orm");
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [e] = await db.insert(schema.estabelecimento).values({ cnes: String(Date.now()).slice(-7), nome: "Hosp faixa teste", tipo: "HOSPITAL" }).returning();
    const ator = { usuarioId: u.id, estabelecimentoId: e.id, perfil: "ADMIN" as const };
    await expect(aihM.proximoNumeroAih(db, ator)).rejects.toThrow(/faixa/);
    await aihM.cadastrarFaixaAih(db, ator, { prefixo: "52261", seqInicio: 100, seqFim: 109 });
    const n = await Promise.all(Array.from({ length: 10 }, () => aihM.proximoNumeroAih(db, ator)));
    expect(new Set(n).size).toBe(10);
    expect(n.every(aihM.numeroAihValido)).toBe(true);
    expect(n.map((x) => x.slice(5, 12)).sort()[0]).toBe("0000100");
    await expect(aihM.proximoNumeroAih(db, ator)).rejects.toThrow(/faixa/);
    await pool.end();
  });
});

describe("campos do e-SUS odontológico no atendimento", () => {
  it("checkbox marcado vira true; ausente vira false (nunca valor fixo)", async () => {
    const { soapSchema } = await import("@/server/prontuario");
    const marcado = soapSchema.parse({ gestante: "on", necessidadesEspeciais: "on" });
    expect([marcado.gestante, marcado.necessidadesEspeciais]).toEqual([true, true]);
    const vazio = soapSchema.parse({});
    expect([vazio.gestante, vazio.necessidadesEspeciais]).toEqual([false, false]);
  });
});
