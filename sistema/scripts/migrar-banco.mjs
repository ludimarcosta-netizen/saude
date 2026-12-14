// Aplica as migrations pendentes (usado pelo serviço "migrate" do docker-compose). Uso: DATABASE_URL=... node scripts/migrar-banco.mjs
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10_000,
});
try {
  await migrate(drizzle(pool), { migrationsFolder: "./migrations" });
  console.log("migrations aplicadas");
} finally {
  await pool.end();
}
