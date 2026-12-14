import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Garante que todos os testes Vitest rodem EXCLUSIVAMENTE no banco isolado `saude_test`,
 * mesmo quando arquivos de teste chamam `process.loadEnvFile(".env")`.
 */
function resolverUrlDeTeste(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const envPath = path.resolve(process.cwd(), ".env");
  if (!process.env.DATABASE_URL && existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("Defina TEST_DATABASE_URL ou DATABASE_URL no .env para rodar os testes.");
  const u = new URL(base);
  const dbName = u.pathname.replace(/^\//, "");
  if (!dbName) throw new Error("DATABASE_URL inválida para testes.");
  if (dbName !== "saude_test") u.pathname = "/saude_test";
  return u.toString();
}

const urlTeste = resolverUrlDeTeste();
const nomeDb = new URL(urlTeste).pathname.replace(/^\//, "");
if (nomeDb === "saude" || nomeDb === "saude_migrado") {
  throw new Error(`BLOQUEIO DE SEGURANÇA: testes não podem rodar no banco "${nomeDb}". Use saude_test.`);
}

process.env.DATABASE_URL = urlTeste;
// Pre-carrega o .env antes dos testes para que chamadas futuras a process.loadEnvFile(".env")
// NÃO sobrescrevam DATABASE_URL nem outras vars já definidas.
const envFile = path.resolve(process.cwd(), ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);
// Reforço explícito após loadEnvFile:
process.env.DATABASE_URL = urlTeste;
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  process.env.SESSION_SECRET = "segredo-apenas-para-testes-automatizados-min-32-chars";
}
