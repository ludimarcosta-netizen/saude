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
const hojeBr = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 7).replace("-", "");
const cab = { competencia: "", orgaoResponsavel: "Secretaria Municipal de Saude", sigla: "SMS", cgcCpf: "07729810000122", orgaoDestino: "SES GO", destinoIndicador: "E" as const, versao: "0.1.0" };

describe("faturamento BPA a partir da produção (PostgreSQL real, SIGTAP real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; schema: typeof import("@/db/schema"); p: typeof import("@/server/prontuario"); cid: typeof import("@/server/cidadao"); f: typeof import("@/server/faturamento") };
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const schema = await import("@/db/schema");
    m = { db, schema, p: await import("@/server/prontuario"), cid: await import("@/server/cidadao"), f: await import("@/server/faturamento") };
    const [u] = await db.select().from(schema.usuario).where(eq(schema.usuario.login, "admin"));
    const [a] = await db.select().from(schema.acesso).where(eq(schema.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    await db.update(schema.usuario).set({ cbo: "225125" }).where(eq(schema.usuario.id, u.id));
    const novo = async (nome: string, extra: object) => (await m.cid.criarCidadao(db, ator, { nome: `${nome} ${suf}`, nascimento: "1992-04-15", sexo: "F", ...extra } as never)).id;
    ids.ok = await novo("Fatura Ok", { cns: cns("89806" + "66" + suf) });
    ids.semDoc = await novo("Fatura SemDoc", {});
    ids.homem = await novo("Fatura Homem", { cns: cns("89807" + "77" + suf), sexo: "M" });
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  const novoLongo = async () => (await m.cid.criarCidadao(m.db, ator, { nome: `NOME MUITO COMPRIDO ${suf} DA SILVA SAURO DOS SANTOS`, nascimento: "1992-04-15", sexo: "F", cns: cns("89808" + "88" + suf) } as never)).id;
  const atender = async (cidadaoId: string, procedimento: string, a = ator) => {
    const at = await m.p.iniciarAtendimento(m.db, a, { cidadaoId, procedimento, avaliacao: "ok", plano: "ok", cid10: "J06.9" });
    await m.p.finalizarAtendimento(m.db, a, at.id);
    return at.id;
  };

  it("trunca nome com mais de 30 caracteres (limite do layout) em vez de falhar", async () => {
    const longo = await novoLongo();
    await atender(longo, "0301010072");
    const r = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    const l = r.arquivo!.split(String.fromCharCode(13, 10)).find((x) => x.includes(`NOME MUITO COMPRIDO ${suf}`.slice(0, 30)));
    expect(l).toBeTruthy();
  });
  it("rejeita procedimento inexistente na SIGTAP", async () => {
    await expect(m.p.iniciarAtendimento(m.db, ator, { cidadaoId: ids.ok, procedimento: "9999999999" })).rejects.toThrow(/SIGTAP/);
  });
  it("gera linha BPA-I válida e aponta problemas sem incluí-los no arquivo", async () => {
    const ok = await atender(ids.ok, "0301010072");
    const semDoc = await atender(ids.semDoc, "0301010072");
    const homem = await atender(ids.homem, "0301010072"); // procedimento sexo I: ok para homem
    const r = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    const probs = r.problemas.filter((x) => [ok, semDoc, homem].includes(x.atendimentoId));
    expect(probs).toEqual([{ atendimentoId: semDoc, motivo: "paciente sem CNS nem CPF" }]);
    const linhas = r.arquivo!.split("\r\n").filter((l) => l.startsWith("03"));
    const minha = linhas.find((l) => l.includes(`FATURA OK ${suf}`))!;
    expect(minha).toBeTruthy();
    expect(minha + "\r\n").toHaveLength(353);
    expect(minha.slice(49, 59)).toBe("0301010072");
    expect(minha.slice(30, 36)).toBe("225125");
    expect(minha.slice(74, 75)).toBe("F");
    expect(minha.slice(81, 85)).toBe("J069");
    expect(minha.slice(85, 88)).toBe("034");
    expect(linhas.some((l) => l.includes(`FATURA SEMDOC ${suf}`))).toBe(false);
    const cab0 = r.arquivo!.split("\r\n")[0];
    expect(Number(cab0.slice(13, 19))).toBe(linhas.length); // contagem do cabeçalho = linhas reais
  });
  it("bloqueia CBO que não executa o procedimento", async () => {
    const [prof] = await m.db.insert(m.schema.usuario).values({ login: `fat-${suf}`, nome: `Prof CBO Ruim ${suf}`, senhaHash: "x", cns: cns("89808" + "88" + suf), cbo: "010105" }).returning();
    const outro = { ...ator, usuarioId: prof.id };
    const id = await atender(ids.ok, "0301010072", outro);
    const r = await m.f.gerarBpaCompetencia(m.db, ator, hojeBr, cab);
    expect(r.problemas.find((x) => x.atendimentoId === id)?.motivo).toMatch(/não executa/);
  });
  it("perfil sem permissão não gera", async () => {
    await expect(m.f.gerarBpaCompetencia(m.db, { ...ator, perfil: "RECEPCAO" }, hojeBr, cab)).rejects.toThrow(/Acesso negado/);
  });
  it("BPA-C agrega por CBO × procedimento × idade e bate com o cabeçalho", async () => {
    await atender(ids.ok, "0301010072");
    const r = await m.f.gerarBpaConsolidadoCompetencia(m.db, ator, hojeBr, cab);
    const linhas = r.arquivo!.split("\r\n").filter((l) => l.startsWith("02"));
    expect(linhas.length).toBe(r.linhas);
    expect(Number(r.arquivo!.slice(13, 19))).toBe(linhas.length);
    const chaves = linhas.map((l) => l.slice(15, 21) + l.slice(26, 36) + l.slice(36, 39));
    expect(new Set(chaves).size).toBe(chaves.length); // sem linhas duplicadas
    const l = linhas.find((x) => x.slice(15, 21) === "225125" && x.slice(26, 36) === "0301010072" && x.slice(36, 39) === "034")!;
    expect(Number(l.slice(39, 45))).toBeGreaterThanOrEqual(2); // vários atendimentos agregados
    expect(l + "\r\n").toHaveLength(50);
  });
});
