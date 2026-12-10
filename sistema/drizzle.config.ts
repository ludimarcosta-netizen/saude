import { defineConfig } from "drizzle-kit";
export default defineConfig({ dialect: "postgresql", schema: "./src/db/schema.ts", out: "./migrations",
  dbCredentials: { url: process.env.DATABASE_URL ?? "postgres://saude:saude@127.0.0.1:5439/saude" } });
