import "./env";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { acesso, estabelecimento, usuario } from "../src/db/schema";
import { hashSenha } from "../src/server/senha";


function cnsProvisorio(base14: string): string {
  const soma = [...base14].reduce((a, d, i) => a + Number(d) * (15 - i), 0);
  for (let d = 0; d < 10; d++) if ((soma + d) % 11 === 0) return base14 + d;
  throw new Error("base inválida");
}

async function main() {
  const senha = process.env.SEED_ADMIN_PASSWORD;
  if (!senha) throw new Error("Defina SEED_ADMIN_PASSWORD no .env");
  // Dados sintéticos: CNES e CNS fictícios, apenas para desenvolvimento.
  let [est] = await db.select().from(estabelecimento).where(eq(estabelecimento.cnes, "0000001"));
  if (!est) [est] = await db.insert(estabelecimento).values({ cnes: "0000001", nome: "UBS Demonstração", tipo: "UBS" }).returning();
  let [u] = await db.select().from(usuario).where(eq(usuario.login, "admin"));
  if (!u) [u] = await db.insert(usuario).values({ login: "admin", nome: "Administrador", senhaHash: await hashSenha(senha), cns: cnsProvisorio("89800000000555") }).returning();
  await db.insert(acesso).values({ usuarioId: u.id, estabelecimentoId: est.id, perfil: "ADMIN" }).onConflictDoNothing();
  console.log("seed ok");
}
main().finally(() => pool.end());
