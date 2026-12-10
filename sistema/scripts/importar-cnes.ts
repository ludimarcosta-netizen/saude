import "./env";
import { eq } from "drizzle-orm";
import { db, pool } from "../src/db/client";
import { acesso, usuario } from "../src/db/schema";
import { buscarEstabelecimentosDoMunicipio } from "../src/lib/integracoes/cnes/api";
import { sincronizarCnes } from "../src/server/cnes";

async function main() {
  const municipio = process.argv[2] ?? "520547";
  const itens = await buscarEstabelecimentosDoMunicipio(municipio);
  const [u] = await db.select().from(usuario).where(eq(usuario.login, "admin"));
  const [a] = await db.select().from(acesso).where(eq(acesso.usuarioId, u.id));
  const r = await sincronizarCnes(db, { usuarioId: u.id, estabelecimentoId: a.estabelecimentoId, perfil: "ADMIN" }, itens);
  console.log(`CNES ${municipio}: ${r.total} estabelecimentos (${r.novos} novos, ${r.atualizados} atualizados)`);
}
main().finally(() => pool.end());
