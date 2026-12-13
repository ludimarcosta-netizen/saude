import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { pisValido } from "@/lib/domain/pis";

process.loadEnvFile(".env");
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const t = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
    for (let d = 0; d < 10; d++) if ((t + d) % 11 === 0) return b + d; }
  throw new Error("x");
}
const suf = String(Date.now()).slice(-6);
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
class Desfazer extends Error {}
// PNG mínimo de 1x1 pixel
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));

describe("dados pessoais e foto do cadastro (PostgreSQL real)", () => {
  let m: { db: typeof import("@/db/client")["db"]; s: typeof import("@/db/schema"); c: typeof import("@/server/cidadao"); f: typeof import("@/server/foto") };
  let pac = "";
  beforeAll(async () => {
    const { db } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, s, c: await import("@/server/cidadao"), f: await import("@/server/foto") };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    pac = (await m.c.criarCidadao(db, ator, { nome: `Pessoal Foto ${suf}`, nascimento: "1980-06-15", sexo: "F", cns: cns("89807" + "95" + suf) } as never)).id;
  });
  afterAll(async () => { (await import("@/db/client")).pool.end(); });

  it("PIS/PASEP: valida o dígito verificador", () => {
    expect(pisValido("12345678919")).toBe(true); // 123.45678.91-9
    expect(pisValido("12345678918")).toBe(false);
    expect(pisValido("11111111111")).toBe(false);
    expect(pisValido("1234567891")).toBe(false);
    expect(pisValido("abc")).toBe(false);
  });

  it("grava documentos e dados sociais, valida formatos e datas, limpa em branco, audita e exige permissão", async () => {
    const r = await m.c.atualizarDadosPessoais(m.db, ator, pac, { rg: " 1234567 ", rgUf: "go", rgEmissaoEm: "2000-01-10", pis: "123.45678.91-9", dnv: "12345678901", ocupacaoCbo: "2251-25", estadoCivil: "2", situacaoFamiliar: "4", grauInstrucao: "3", religiao: "4" });
    expect([r.rg, r.rgUf, r.rgEmissaoEm, r.pis, r.dnv, r.ocupacaoCbo, r.estadoCivil, r.situacaoFamiliar, r.grauInstrucao, r.religiao]).toEqual(["1234567", "GO", "2000-01-10", "12345678919", "12345678901", "225125", "2", "4", "3", "4"]);
    await expect(m.c.atualizarDadosPessoais(m.db, ator, pac, { pis: "12345678918" })).rejects.toThrow(/PIS.PASEP inválido/);
    await expect(m.c.atualizarDadosPessoais(m.db, ator, pac, { dnv: "123" })).rejects.toThrow(/11 dígitos/);
    await expect(m.c.atualizarDadosPessoais(m.db, ator, pac, { ocupacaoCbo: "12345" })).rejects.toThrow(/CBO com 6 dígitos/);
    await expect(m.c.atualizarDadosPessoais(m.db, ator, pac, { rgUf: "GOIAS" })).rejects.toThrow(/UF do RG/);
    await expect(m.c.atualizarDadosPessoais(m.db, ator, pac, { rgEmissaoEm: "2999-01-01" })).rejects.toThrow(/futuro/);
    await expect(m.c.atualizarDadosPessoais(m.db, ator, pac, { rgEmissaoEm: "1970-01-01" })).rejects.toThrow(/anterior ao nascimento/);
    await expect(m.c.atualizarDadosPessoais(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, pac, { rg: "1" })).rejects.toThrow(/negado/);
    const log = await m.db.select().from(m.s.auditLog).where(eq(m.s.auditLog.entidadeId, pac));
    expect(log.some((l) => JSON.stringify(l.depois ?? {}).includes("12345678919"))).toBe(true);
    const limpo = await m.c.atualizarDadosPessoais(m.db, ator, pac, {}); // tudo em branco: limpa
    expect([limpo.rg, limpo.pis, limpo.estadoCivil]).toEqual([null, null, null]);
  });

  it("com catálogo carregado, recusa código fora dele (transação desfeita)", async () => {
    try {
      await m.db.transaction(async (tx) => {
        const db = tx as unknown as typeof m.db;
        await db.insert(m.s.dominioPessoal).values([{ tipo: "ESTADO_CIVIL", codigo: "1", nome: "SOLTEIRO" }, { tipo: "ESTADO_CIVIL", codigo: "2", nome: "CASADO" }]);
        expect((await m.c.dominiosPessoais(db, ator)).estadoCivil.map((x) => x.nome)).toEqual(["CASADO", "SOLTEIRO"]);
        await m.c.atualizarDadosPessoais(db, ator, pac, { estadoCivil: "2" });
        await expect(m.c.atualizarDadosPessoais(db, ator, pac, { estadoCivil: "9" })).rejects.toThrow(/Estado civil não consta no catálogo/);
        throw new Desfazer();
      });
    } catch (e) { if (!(e instanceof Desfazer)) throw e; }
  });

  it("foto: só JPG ou PNG de verdade, até 2 MB; troca, lê, remove; quem escreve no cadastro grava e quem lê o cadastro vê", async () => {
    await expect(m.f.definirFoto(m.db, ator, pac, { nome: "x.pdf", bytes: Uint8Array.from([0x25, 0x50, 0x44, 0x46, 1, 2, 3]) })).rejects.toThrow(/JPG ou PNG/);
    await expect(m.f.definirFoto(m.db, ator, pac, { nome: "falsa.png", bytes: Uint8Array.from([1, 2, 3, 4, 5]) })).rejects.toThrow(/não corresponde/);
    await expect(m.f.definirFoto(m.db, ator, pac, { nome: "grande.png", bytes: Uint8Array.from([...PNG.slice(0, 8), ...new Uint8Array(2 * 1024 * 1024)]) })).rejects.toThrow(/2 MB/);
    await expect(m.f.lerFoto(m.db, ator, pac)).rejects.toThrow(/não encontrada/);
    await m.f.definirFoto(m.db, { ...ator, perfil: "RECEPCAO" as const }, pac, { nome: "foto.PNG", bytes: PNG }); // a recepção grava (cadastro)
    const l = await m.f.lerFoto(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, pac); // e quem só lê o cadastro vê
    expect([l.mime, Buffer.from(l.bytes).equals(Buffer.from(PNG))]).toEqual(["image/png", true]);
    await expect(m.f.definirFoto(m.db, { ...ator, perfil: "FARMACEUTICO" as const }, pac, { nome: "f.png", bytes: PNG })).rejects.toThrow(/negado/);
    const [c] = await m.db.select({ e: m.s.cidadao.fotoExt, h: m.s.cidadao.fotoSha256 }).from(m.s.cidadao).where(eq(m.s.cidadao.id, pac));
    expect([c.e, c.h?.length]).toEqual(["png", 64]);
    await m.f.removerFoto(m.db, ator, pac);
    await expect(m.f.lerFoto(m.db, ator, pac)).rejects.toThrow(/não encontrada/);
    await expect(m.f.removerFoto(m.db, ator, pac)).rejects.toThrow(/não tem foto/);
  });
});
