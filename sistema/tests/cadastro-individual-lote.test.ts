import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { unzipSync } from "fflate";

process.loadEnvFile(".env");
process.env.ESUS_JUSTIFICATIVA_SEM_CPF = "1"; // lido na carga do módulo esus
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-5);

describe("lote de Cadastro Individual (PostgreSQL real)", () => {
  it("gera ficha para quem está completo e lista pendência de quem não está", async () => {
    const { db, pool } = await import("@/db/client");
    const s = await import("@/db/schema");
    const { criarCidadao, atualizarContato } = await import("@/server/cidadao");
    const { criarFamilia } = await import("@/server/territorio");
    const { gerarLoteCadastroIndividual } = await import("@/server/esus");
    const { instalacaoDoAmbiente } = await import("@/lib/integracoes/esus/instalacao");
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [a] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = a.estabelecimentoId;
    const profCns = cns(`7011${suf}0001`.slice(0, 13));
    await db.update(s.usuario).set({ cns: profCns, cbo: "225125" }).where(eq(s.usuario.id, u.id));
    const completo = await criarCidadao(db, ator, { nome: `Cadastro Completo ${suf}`, nascimento: "1985-05-05", sexo: "F", nomeMae: "Mae Teste", cns: cns(`7022${suf}0001`.slice(0, 13)) } as never);
    const incompleto = await criarCidadao(db, ator, { nome: `Cadastro Incompleto ${suf}`, nascimento: "1990-01-01", sexo: "M", cns: cns(`7033${suf}0001`.slice(0, 13)) } as never);
    await atualizarContato(db, ator, completo.id, { racaCor: "3", nacionalidade: "1", telefone: "64999990000", municipioNascimentoIbge: "5205497", situacaoRua: "false" } as never);
    await criarFamilia(db, ator, { responsavelId: completo.id, membrosIds: [incompleto.id], endereco: {} } as never);
    const env = { ESUS_IBGE: "5205497", ESUS_CNPJ: "12345678000195", ESUS_RAZAO_SOCIAL: "Fundo de Teste" };
    const { ibge, instalacao } = instalacaoDoAmbiente(env);
    const r = await gerarLoteCadastroIndividual(db, ator, { profissionalLogin: "admin", ibge, instalacao });
    expect(r.arquivo).not.toBeNull();
    expect(Object.keys(unzipSync(r.arquivo!)).length).toBeGreaterThanOrEqual(1);
    expect(r.pendencias.some((p) => p.includes(incompleto.id.slice(0, 8)))).toBe(true);
    expect(r.pendencias.some((p) => p.includes(completo.id.slice(0, 8)))).toBe(false);
    await expect(gerarLoteCadastroIndividual(db, { ...ator, perfil: "RECEPCAO" as never }, { profissionalLogin: "admin", ibge, instalacao })).rejects.toThrow(/Acesso negado/);
    await pool.end();
  });
});
