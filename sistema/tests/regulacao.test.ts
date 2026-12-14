import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const esp = `Cardiologia ${Date.now()}`; // relógio inteiro: com 6 dígitos o nome se repetia a cada ~17 min e pedidos abertos de execuções antigas entravam na fila
const just = "Dor torácica atípica recorrente, ECG alterado";

describe("regulação: encaminhamentos e fila por risco (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; r: typeof import("@/server/regulacao") };
  const p: string[] = [];
  const ids: string[] = [];
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    const cid = await import("@/server/cidadao");
    m = { db, r: await import("@/server/regulacao") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    for (const n of ["A", "B", "C"]) p.push((await cid.criarCidadao(db, ator, { nome: `Regula ${n} ${suf}`, nascimento: "1960-01-01", sexo: "M" } as never)).id);
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });
  const sol = (i: number, risco: "VERMELHO" | "AMARELO" | "VERDE" | "AZUL") => m.r.solicitar(m.db, ator, { cidadaoId: p[i], especialidade: esp, cid10: "R07.4", risco, justificativa: just });

  it("ordena a fila por risco e depois por antiguidade, com posição", async () => {
    ids.push((await sol(0, "VERDE")).id);
    ids.push((await sol(1, "VERMELHO")).id);
    ids.push((await sol(2, "VERDE")).id);
    const f = await m.r.filaDeRegulacao(m.db, ator, esp);
    expect(f.map((x) => x.e.id)).toEqual([ids[1], ids[0], ids[2]]);
    expect(f.map((x) => x.posicao)).toEqual([1, 2, 3]);
  });

  it("bloqueia pedido duplicado em aberto para a mesma especialidade", async () => {
    await expect(sol(0, "AMARELO")).rejects.toThrow(/em aberto/);
  });

  it("agenda, conclui e não volta atrás", async () => {
    const a = await m.r.agendar(m.db, ator, ids[1], { destino: "Hospital Regional", dataAgendada: "2027-01-20" });
    expect(a.status).toBe("AGENDADO");
    await expect(m.r.agendar(m.db, ator, ids[1], { destino: "Outro", dataAgendada: "2027-01-21" })).rejects.toThrow(/pendente/);
    expect((await m.r.filaDeRegulacao(m.db, ator, esp)).some((x) => x.e.id === ids[1])).toBe(false);
    expect((await m.r.acompanhar(m.db, ator)).some((x) => x.e.id === ids[1])).toBe(true);
    expect((await m.r.concluir(m.db, ator, ids[1])).status).toBe("REALIZADO");
    await expect(m.r.concluir(m.db, ator, ids[1])).rejects.toThrow(/agendado/);
  });

  it("cancelamento exige motivo; valida entradas e permissões", async () => {
    await expect(m.r.cancelar(m.db, ator, ids[0], "x")).rejects.toThrow();
    expect((await m.r.cancelar(m.db, ator, ids[0], "Paciente mudou de município")).status).toBe("CANCELADO");
    await expect(m.r.cancelar(m.db, ator, ids[0], "Paciente mudou de município")).rejects.toThrow(/encerrado/);
    await expect(m.r.solicitar(m.db, ator, { cidadaoId: p[0], especialidade: "X", cid10: "R07.4", risco: "AZUL", justificativa: "curta" })).rejects.toThrow();
    await expect(m.r.solicitar(m.db, { ...ator, perfil: "FARMACEUTICO" }, { cidadaoId: p[0], especialidade: esp, cid10: "R07.4", risco: "AZUL", justificativa: just })).rejects.toThrow(/Acesso negado/);
    await expect(m.r.agendar(m.db, { ...ator, perfil: "RECEPCAO" }, ids[2], { destino: "Hospital", dataAgendada: "2027-02-01" })).rejects.toThrow(/Acesso negado/);
  });
  it("guia de encaminhamento para impressão traz paciente, justificativa e solicitante", async () => {
    const e = await sol(0, "AMARELO");
    const x = await m.r.encaminhamentoParaImpressao(m.db, ator, e.id);
    expect([x.e.cid10, x.e.justificativa, x.paciente.length > 0, x.profissional.length > 0]).toEqual(["R07.4", just, true, true]);
    await expect(m.r.encaminhamentoParaImpressao(m.db, { ...ator, estabelecimentoId: "00000000-0000-4000-8000-000000000000" }, e.id)).rejects.toThrow(/não encontrado/);
  });
});
