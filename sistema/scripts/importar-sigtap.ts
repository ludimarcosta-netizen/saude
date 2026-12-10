import "./env";
import { db, pool } from "../src/db/client";
import { lerTabelaSigtap } from "../src/lib/integracoes/sigtap/carga";
import { importarSigtap } from "../src/server/sigtap";

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error("uso: tsx scripts/importar-sigtap.ts <pasta da Tabela Unificada extraída>");
  const r = await importarSigtap(db, lerTabelaSigtap(dir));
  console.log("SIGTAP importada:", r);
}
main().finally(() => pool.end());
