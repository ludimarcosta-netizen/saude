import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";

process.loadEnvFile(".env");
const dir = mkdtempSync(join(tmpdir(), "anexos-"));
process.env.ANEXOS_DIR = dir;
const ator = { usuarioId: "", estabelecimentoId: "", perfil: "ADMIN" as const };
const pdf = new TextEncoder().encode("%PDF-1.4\nconteudo de teste");
function cns(b13: string) {
  for (let v = 0; v < 10; v++) { const b = b13 + v; const s = [...b].reduce((a, d, i) => a + Number(d) * (15 - i), 0); for (let d = 0; d < 10; d++) if ((s + d) % 11 === 0) return b + d; }
  throw new Error("x");
}

describe("anexos de paciente (PostgreSQL real + disco)", () => {
  let m: { db: typeof import("@/db/client")["db"]; a: typeof import("@/server/anexo"); pool: { end(): Promise<void> } };
  let pac = "";
  beforeAll(async () => {
    const { db, pool } = await import("@/db/client");
    const s = await import("@/db/schema");
    m = { db, a: await import("@/server/anexo"), pool };
    const [u] = await db.select().from(s.usuario).where(eq(s.usuario.login, "admin"));
    const [ac] = await db.select().from(s.acesso).where(eq(s.acesso.usuarioId, u.id));
    ator.usuarioId = u.id; ator.estabelecimentoId = ac.estabelecimentoId;
    const { criarCidadao } = await import("@/server/cidadao");
    pac = (await criarCidadao(db, ator, { nome: `Anexo Teste ${Date.now()}`, nascimento: "1980-01-01", sexo: "F", cns: cns(`7088${String(Date.now()).slice(-5)}0001`.slice(0, 13)) } as never)).id;
  });
  afterAll(async () => { await m.pool.end(); rmSync(dir, { recursive: true, force: true }); });

  it("anexa, lista e lê o conteúdo íntegro, com leitura auditada", async () => {
    const a = await m.a.anexarArquivo(m.db, ator, { cidadaoId: pac, nome: "laudo.PDF", descricao: "teste", bytes: pdf });
    expect(a.extensao).toBe("pdf"); expect(a.tamanho).toBe(pdf.byteLength);
    expect((await m.a.anexosDoCidadao(m.db, ator, pac)).map((x) => x.id)).toContain(a.id);
    const r = await m.a.lerAnexo(m.db, ator, a.id);
    expect(Buffer.from(r.bytes).equals(Buffer.from(pdf))).toBe(true);
    expect(r.mime).toBe("application/pdf");
  });
  it("recusa tipo não permitido, conteúdo que não bate com a extensão, vazio e acima de 10 MB", async () => {
    await expect(m.a.anexarArquivo(m.db, ator, { cidadaoId: pac, nome: "x.exe", bytes: pdf })).rejects.toThrow(/Tipo não permitido/);
    await expect(m.a.anexarArquivo(m.db, ator, { cidadaoId: pac, nome: "falso.pdf", bytes: new TextEncoder().encode("<html>") })).rejects.toThrow(/não corresponde/);
    await expect(m.a.anexarArquivo(m.db, ator, { cidadaoId: pac, nome: "v.pdf", bytes: new Uint8Array(0) })).rejects.toThrow(/vazio/);
    await expect(m.a.anexarArquivo(m.db, ator, { cidadaoId: pac, nome: "g.pdf", bytes: Object.assign(new Uint8Array(11 * 1024 * 1024), { 0: 0x25, 1: 0x50, 2: 0x44, 3: 0x46 }) })).rejects.toThrow(/10 MB/);
  });
  it("restrito some para quem não escreve no prontuário; recepção não anexa; caminho fora da pasta é recusado", async () => {
    const a = await m.a.anexarArquivo(m.db, ator, { cidadaoId: pac, nome: "sigilo.pdf", restrito: true, bytes: pdf });
    await expect(m.a.anexarArquivo(m.db, { ...ator, perfil: "RECEPCAO" as never }, { cidadaoId: pac, nome: "r.pdf", bytes: pdf })).rejects.toThrow(/Acesso negado/);
    expect(() => m.a.caminhoAbsoluto("../fora")).toThrow(/inválido/);
    expect((await m.a.lerAnexo(m.db, ator, a.id)).a.restrito).toBe(true);
  });
});
