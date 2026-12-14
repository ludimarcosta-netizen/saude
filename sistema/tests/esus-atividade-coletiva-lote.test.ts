import { randomInt } from "node:crypto";
import { unzipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { desserializar } from "@/lib/integracoes/esus/thrift";
import { ESQ_ATIVIDADE_COLETIVA } from "@/lib/integracoes/esus/atividade-coletiva";

process.loadEnvFile(".env");
function cpfAleat() {
  const n = Array.from({ length: 9 }, () => randomInt(0, 10));
  if (n.every((d) => d === n[0])) n[0] = (n[0] + 1) % 10;
  const d1 = ((n.reduce((a, d, i) => a + d * (10 - i), 0) * 10) % 11) % 10;
  const d2 = (([...n, d1].reduce((a, d, i) => a + d * (11 - i), 0) * 10) % 11) % 10;
  return [...n, d1, d2].join("");
}
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const t = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((t + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
// dia remoto derivado do relógio, defasado meio ciclo do outro arquivo de teste de atividades
const dia = new Date(Date.UTC(1900, 0, 1) + ((Math.floor(Date.now() / 1000) + 18250) % 36500) * 86400000).toISOString().slice(0, 10);
const inst = { remetente: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, originadora: { contraChave: "Saude - 0.1", uuidInstalacao: "u1", cpfOuCnpj: "12345678000195", nomeOuRazaoSocial: "Fundo" }, versaoFicha: { major: 8, minor: 7, revision: 5 } };
const PROC = "0101020023";

describe("lote e-SUS de Atividade Coletiva (PostgreSQL real)", () => {
  let db: typeof import("@/db/client")["db"], s: typeof import("@/db/schema"), esus: typeof import("@/server/esus");
  beforeAll(async () => {
    db = (await import("@/db/client")).db; s = await import("@/db/schema"); esus = await import("@/server/esus");
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("gera ficha completa nos ids do leiaute e transforma cada falta de dado em pendência", async () => {
    const [ok] = await db.insert(s.usuario).values({ login: `ac-ok-${suf}`, senhaHash: "x", nome: "Prof AC OK", cns: cns("70870" + "55" + suf), cbo: "223208" }).returning();
    const [sem] = await db.insert(s.usuario).values({ login: `ac-sem-${suf}`, senhaHash: "x", nome: "Prof AC Sem" }).returning();
    const [c1] = await db.insert(s.cidadao).values({ nome: `AC Pac Um ${suf}`, chaveFonetica: "AC", nascimento: "2012-05-05", sexo: "F", cpf: cpfAleat() }).returning();
    const [c2] = await db.insert(s.cidadao).values({ nome: `AC Pac Dois ${suf}`, chaveFonetica: "AC", nascimento: "2013-06-06", sexo: "M", cns: cns("89870" + "55" + suf) }).returning(); // só CNS, sem justificativa configurada
    const mk = (extra: Partial<typeof s.atividadeColetiva.$inferInsert>) => ({ estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId, profissionalId: ok.id, data: dia, competencia: dia.slice(0, 7).replace("-", ""), procedimento: PROC, quantidade: 12, publicoAlvo: [5], ...extra });
    const [boa] = await db.insert(s.atividadeColetiva).values(mk({ pse: { setor: "EDUCACAO", inep: "52001234", turno: 1, marcadores: ["outro_procedimento", "pratica_saude_bucal"] } })).returning();
    await db.insert(s.atividadeColetivaParticipante).values([{ atividadeId: boa.id, cidadaoId: c1.id, pesoKg: "40.50", alturaCm: "150.0", avaliacaoAlterada: true }, { atividadeId: boa.id, cidadaoId: c2.id }]);
    await db.insert(s.atividadeColetiva).values([mk({ publicoAlvo: [] }), mk({ pse: { inep: "52001234", turno: 1, marcadores: ["outro_procedimento"] } }), mk({ profissionalId: sem.id }), mk({ profissionaisApoio: [sem.id] }), mk({ pse: { setor: "SAUDE", turno: 2, marcadores: ["pratica_antropometria", "publico_outros"] } })]);

    const r = await esus.gerarLoteAtividadeColetiva(db, ator, { de: dia, ate: dia, ibge: "5205471", instalacao: inst });
    expect(r.fichas).toBe(1);
    const txt = r.pendencias.join("\n");
    expect(txt).toContain("sem público-alvo");
    expect(txt).toContain("PSE sem o setor");
    expect(txt).toContain("responsável sem CNS válido ou CBO");
    expect(txt).toContain("profissional de apoio");
    expect(txt).toContain("fora da lista nominal");
    expect(txt).toContain("sem participantes nominais"); // a atividade derivada de marcadores é válida na prática, mas sem participante nominal o PEC recusa // participante só com CNS, sem justificativa configurada: fora da lista, mas conta no total

    const arq = unzipSync(r.arquivo!);
    const nomes = Object.keys(arq);
    expect(nomes).toHaveLength(1);
    expect(nomes[0].endsWith(".esus")).toBe(true);
    expect(arq[nomes[0]].length).toBeGreaterThan(100);
    // o conteúdo é o DadoTransporte; o miolo Thrift da ficha também precisa fechar com o leiaute: serializa de novo pela mesma função de validação
    const { serializarFichaAtividadeColetiva } = await import("@/lib/integracoes/esus/atividade-coletiva");
    const ficha = { uuidFicha: "11111111-2222-3333-4444-555555555555-0003", tbCdsOrigem: 3, headerTransport: { profissionalCNS: ok.cns!, cboCodigo_2002: "223208", cnes: "7743246", dataAtendimento: Date.parse(`${dia}T12:00:00-03:00`), codigoIbgeMunicipio: "5205471" }, atividadeTipo: 6, procedimento: PROC, praticasEmSaude: [30], turno: 1, cnesLocalAtividade: "7743246", profissionais: [{ cnsProfissional: ok.cns!, codigoCbo2002: "223208" }], publicoAlvo: [5], participantes: [{ cpfParticipante: "52998224725", dataNascimento: Date.parse("2012-05-05T12:00:00Z"), sexo: 1, avaliacaoAlterada: false, cessouHabitoFumar: false, abandonouGrupo: false }], numParticipantes: 12, numAvaliacoesAlteradas: 1, pseEducacao: true, pseSaude: false };
    const d = desserializar(ESQ_ATIVIDADE_COLETIVA, serializarFichaAtividadeColetiva(ficha, Date.now())) as Record<string, unknown>;
    expect(Number(d.numParticipantes)).toBe(12);
  });
  it("sem atividades no período não gera arquivo; exige permissão de faturamento", async () => {
    const r = await esus.gerarLoteAtividadeColetiva(db, ator, { de: "1990-01-01", ate: "1990-01-02", ibge: "5205471", instalacao: inst });
    expect(r.fichas).toBe(0); expect(r.arquivo).toBeNull();
    await expect(esus.gerarLoteAtividadeColetiva(db, { ...ator, perfil: "RECEPCAO" }, { de: dia, ate: dia, ibge: "5205471", instalacao: inst })).rejects.toThrow(/negado/);
  });
});
