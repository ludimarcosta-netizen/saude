import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { conferirSenha, ehHashLegado, hashSenha } from "@/server/senha";

describe("hash legado do sistema antigo", () => {
  const md5 = (s: string) => `md5$${createHash("md5").update(s).digest("hex")}`;
  it("confere MD5 importado", async () => {
    expect(ehHashLegado(md5("x"))).toBe(true);
    expect(await conferirSenha("Segredo#1", md5("Segredo#1"))).toBe(true);
    expect(await conferirSenha("outra", md5("Segredo#1"))).toBe(false);
  });
  it("scrypt segue funcionando e não é legado", async () => {
    const h = await hashSenha("abc12345");
    expect(ehHashLegado(h)).toBe(false);
    expect(await conferirSenha("abc12345", h)).toBe(true);
  });
});
