import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { calcularRiscoFamiliar } from "@/server/risco-familiar";

const zero = { acamados: 0, deficientesFisicos: 0, deficientesMentais: 0, desnutricao: 0, dependentesQuimicos: 0, desempregados: 0, analfabetos: 0, menoresSeisMeses: 0, maioresSetentaAnos: 0, hipertensos: 0, diabeticos: 0, baixaCondicaoSaneamento: false, moradoresPorComodo: 0 };

describe("risco familiar (mesma escala do SIGSS)", () => {
  it("pontua pelos pesos 3, 2 e 1 e classifica R1/R2/R3 nos mesmos cortes", () => {
    expect(calcularRiscoFamiliar(zero)).toEqual({ escore: 0, risco: "R1" });
    expect(calcularRiscoFamiliar({ ...zero, baixaCondicaoSaneamento: true, hipertensos: 1 })).toEqual({ escore: 4, risco: "R1" }); // caso real do banco antigo: escore 4, R1
    expect(calcularRiscoFamiliar({ ...zero, acamados: 2 })).toEqual({ escore: 6, risco: "R1" });
    expect(calcularRiscoFamiliar({ ...zero, acamados: 2, analfabetos: 1 })).toEqual({ escore: 7, risco: "R2" });
    expect(calcularRiscoFamiliar({ ...zero, dependentesQuimicos: 2, diabeticos: 2, hipertensos: 2 })).toEqual({ escore: 8, risco: "R2" });
    expect(calcularRiscoFamiliar({ ...zero, acamados: 1, desempregados: 1, hipertensos: 1, diabeticos: 1, analfabetos: 1, moradoresPorComodo: 2 })).toEqual({ escore: 11, risco: "R3" });
  });
  it("moradores por cômodo: 0 → 0, 1 → 2, mais de 1 → 3", () => {
    expect([0, 1, 2, 5].map((m) => calcularRiscoFamiliar({ ...zero, moradoresPorComodo: m }).escore)).toEqual([0, 2, 3, 3]);
  });
});

process.loadEnvFile(".env");
describe("risco familiar: registro e histórico (PostgreSQL real)", () => {
  const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
  const suf = String(Date.now()).slice(-6);
  let m: { db: typeof import("@/db/client")["db"]; r: typeof import("@/server/risco-familiar"); t: typeof import("@/server/territorio") };
  let fam = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, r: await import("@/server/risco-familiar"), t: await import("@/server/territorio") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    const c = await cid.criarCidadao(db, ator, { nome: `Resp Risco ${suf}`, nascimento: "1980-01-01", sexo: "F" } as never);
    fam = (await m.t.criarFamilia(db, ator, { responsavelId: c.id, endereco: { logradouro: "Rua Teste", numero: "1", bairro: "Centro" } } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });
  it("grava escore e classe, guarda histórico e aparece na lista de famílias", async () => {
    const r1 = await m.r.registrarRiscoFamiliar(m.db, ator, { familiaId: fam, acamados: "1", hipertensos: "2", baixaCondicaoSaneamento: "on" } as never);
    expect([r1.escore, r1.risco]).toEqual([8, "R2"]);
    const r2 = await m.r.registrarRiscoFamiliar(m.db, ator, { familiaId: fam, acamados: "3" } as never);
    expect([r2.escore, r2.risco]).toEqual([9, "R3"]);
    expect((await m.r.historicoRiscoFamiliar(m.db, ator, fam)).map((x) => x.risco)).toEqual(["R3", "R2"]);
    expect((await m.t.familiasDaUnidade(m.db, ator)).find((f) => f.id === fam)?.risco).toBe("R3");
    await expect(m.r.registrarRiscoFamiliar(m.db, { ...ator, perfil: "FARMACEUTICO" }, { familiaId: fam } as never)).rejects.toThrow(/negado/);
    await expect(m.r.registrarRiscoFamiliar(m.db, ator, { familiaId: "00000000-0000-4000-8000-000000000000" } as never)).rejects.toThrow(/não encontrada/);
  });
});
