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
const CNS1 = cns("89804" + "44" + suf);
const dados = (n: string) => ({
  numeroAih: n, orgaoEmissor: "M520547001", municipioHospital: "520547", especialidade: "03", dataEmissao: "2026-12-01", procedimentoRealizado: "0303010010",
  motivoSaida: "12", docMedicoSolicitante: "52998224725", docMedicoResponsavel: "708604155363490", docDiretorClinico: "708604155363490", docAutorizador: "708604155363490",
  racaCor: "03" as const, tipoLogradouro: "081", logradouro: "Rua das Flores", numeroEndereco: "10", bairro: "Centro", municipioResidencia: "520547", uf: "go", prontuario: "P1", nomeResponsavel: "Maria Silva",
});

describe("AIH a partir da internação (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; a: typeof import("@/server/aih"); i: typeof import("@/server/internacao"); cid: typeof import("@/server/cidadao"); s: typeof import("@/db/schema") };
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, a: await import("@/server/aih"), i: await import("@/server/internacao"), cid: await import("@/server/cidadao") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    ids.l = (await m.i.criarLeito(db, ator, { codigo: `AIH-${suf}`, setor: "Clínica" })).id;
    ids.p = (await m.cid.criarCidadao(db, ator, { nome: `Paciente Aih ${suf}`, nascimento: "1970-01-01", sexo: "M", cns: CNS1, nomeMae: "Mae Aih" } as never)).id;
    ids.q = (await m.cid.criarCidadao(db, ator, { nome: `Paciente Sem Dados ${suf}`, nascimento: "1971-01-01", sexo: "F", cns: cns("89803" + "33" + suf), nomeMae: "Mae X" } as never)).id;
    ids.l2 = (await m.i.criarLeito(db, ator, { codigo: `AIH2-${suf}`, setor: "Clínica" })).id;
    ids.i1 = (await m.i.internar(db, ator, { cidadaoId: ids.p, leitoId: ids.l, carater: "URGENCIA", cidPrincipal: "J18.9" })).id;
    ids.i2 = (await m.i.internar(db, ator, { cidadaoId: ids.q, leitoId: ids.l2, carater: "ELETIVO", cidPrincipal: "I10" })).id;
    await m.i.darAlta(db, ator, ids.i1, "MELHORADO");
    await m.i.darAlta(db, ator, ids.i2, "CURADO");
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("valida os dados e exige permissão de faturamento", async () => {
    await expect(m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados("123") })).rejects.toThrow();
    await expect(m.a.salvarDadosAih(m.db, { ...ator, perfil: "RECEPCAO" }, ids.i1, dados("5226000" + suf))).rejects.toThrow(/negado/);
  });

  it("gera o lote: internação completa vira registro de 1800 colunas; incompleta vira pendência", async () => {
    await m.a.salvarDadosAih(m.db, ator, ids.i1, dados("5226" + suf.padStart(9, "0")));
    const agora = new Date(); const comp = `${agora.getUTCFullYear()}${String(agora.getUTCMonth() + 1).padStart(2, "0")}`;
    const r = await m.a.gerarLoteAih(m.db, ator, comp, 1);
    const meu = r.itens.find((x) => x.internacaoId === ids.i1)!;
    expect(meu.registro).toHaveLength(1800);
    expect(meu.registro.slice(43, 56)).toBe("5226" + suf.padStart(9, "0"));
    expect(meu.registro.slice(249, 253)).toBe("J189");
    expect(meu.registro.slice(181, 183)).toBe("02"); // caráter urgência
    expect(meu.registro.slice(501, 516)).toBe(CNS1);
    expect(meu.registro.slice(630, 632)).toBe("GO");
    expect(r.pendencias.find((p) => p.internacaoId === ids.i2)?.motivo).toMatch(/não preenchidos/);
    expect(r.arquivo.endsWith("\r\n")).toBe(true);
  });

  it("atualiza em vez de duplicar e rejeita competência inválida", async () => {
    const n = "5226" + suf.padStart(9, "0");
    const r = await m.a.salvarDadosAih(m.db, ator, ids.i1, { ...dados(n), bairro: "Setor Sul" });
    expect(r.bairro).toBe("Setor Sul");
    await expect(m.a.gerarLoteAih(m.db, ator, "202613", 1)).rejects.toThrow(/inválida/);
  });
});
