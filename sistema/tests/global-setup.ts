import { existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { hashSenha } from "../src/server/senha";

function obterUrlTeste(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const envPath = path.resolve(process.cwd(), ".env");
  if (!process.env.DATABASE_URL && existsSync(envPath)) process.loadEnvFile(envPath);
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error("Defina TEST_DATABASE_URL ou DATABASE_URL para globalSetup.");
  const u = new URL(base);
  u.pathname = "/saude_test";
  return u.toString();
}

export async function setup() {
  const url = obterUrlTeste();
  const u = new URL(url);
  const dbName = u.pathname.replace(/^\//, "");
  if (dbName !== "saude_test") throw new Error(`globalSetup recusado para banco "${dbName}"`);

  // Garante criação de saude_test se ainda não existir
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const adminPool = new pg.Pool({ connectionString: adminUrl.toString() });
  try {
    const r = await adminPool.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (r.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
    }
  } finally {
    await adminPool.end();
  }

  const pool = new pg.Pool({ connectionString: url });
  try {
    await migrate(drizzle(pool), { migrationsFolder: path.resolve(process.cwd(), "migrations") });

    // Garante usuário admin e estabelecimento base para testes de integração
    const est = await pool.query(`SELECT id FROM estabelecimento WHERE cnes = '0000001' LIMIT 1`);
    let estId = est.rows[0]?.id as string | undefined;
    if (!estId) {
      const ins = await pool.query(
        `INSERT INTO estabelecimento (cnes, nome, tipo) VALUES ('0000001', 'UBS Demonstração', 'UBS') RETURNING id`,
      );
      estId = ins.rows[0].id as string;
    }

    const usr = await pool.query(`SELECT id FROM usuario WHERE login = 'admin' LIMIT 1`);
    let usrId = usr.rows[0]?.id as string | undefined;
    if (!usrId) {
      const senha = process.env.SEED_ADMIN_PASSWORD || "Teste@1234";
      const hash = await hashSenha(senha);
      const ins = await pool.query(
        `INSERT INTO usuario (login, nome, senha_hash, cns) VALUES ('admin', 'Administrador', $1, '898000000005553') RETURNING id`,
        [hash],
      );
      usrId = ins.rows[0].id as string;
    }

    await pool.query(
      `INSERT INTO acesso (usuario_id, estabelecimento_id, perfil) VALUES ($1, $2, 'ADMIN') ON CONFLICT DO NOTHING`,
      [usrId, estId],
    );
  } finally {
    await pool.end();
  }
}
