import "./env";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { usuario } from "../src/db/schema";
import { hashSenha } from "../src/server/senha";

async function main() {
  const [login, senha] = process.argv.slice(2);
  if (!login || !senha) throw new Error("uso: tsx scripts/definir-senha.ts <login> <senha>");
  await db.update(usuario).set({ senhaHash: await hashSenha(senha) }).where(eq(usuario.login, login));
  console.log("ok");
}
main().finally(() => pool.end());
