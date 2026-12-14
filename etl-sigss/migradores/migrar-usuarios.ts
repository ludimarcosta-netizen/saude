// Importa usuários do sistema antigo (login, hash MD5 legado, nome, CNS) de um JSONL fora do repositório.
// O hash entra como "md5$<hex>" e é regravado em scrypt no primeiro login bem-sucedido (src/server/auth.ts).
// Acesso: perfil RECEPCAO (menor privilégio) em todos os estabelecimentos; o administrador ajusta depois.
// Uso: DATABASE_URL=<banco de migração> npx tsx scripts/migrar-usuarios.ts <arquivo.jsonl>
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { acesso, estabelecimento, usuario } from "../../sistema/src/db/schema";
import { cnsValido } from "../../sistema/src/lib/domain/cns";

type U = { login: string | null; hash: string | null; nome: string | null; cns: string | null; ativo: boolean };
const arquivo = process.argv[2];
if (!arquivo) throw new Error("Informe o arquivo .jsonl");

async function main() {
  const linhas = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as U);
  const estabs = await db.select().from(estabelecimento);
  const r = { lidos: linhas.length, novos: 0, existentes: 0, semHash: 0, semNome: 0, inativos: 0, loginRepetido: 0, acessos: 0 };
  const vistos = new Set<string>();
  for (const l of linhas) {
    const login = l.login?.trim().toLowerCase();
    if (!login) continue;
    if (vistos.has(login)) { r.loginRepetido++; continue; }
    vistos.add(login);
    if (!l.hash || !/^[0-9a-f]{32}$/.test(l.hash)) { r.semHash++; continue; }
    if (!l.nome?.trim()) { r.semNome++; continue; }
    const [ex] = await db.select().from(usuario).where(eq(usuario.login, login));
    if (ex) { r.existentes++; continue; }
    const digitos = l.cns?.replace(/\D/g, "") ?? "";
    const cns = cnsValido(digitos) ? digitos : null;
    const [u] = await db.insert(usuario).values({ login, senhaHash: `md5$${l.hash}`, nome: l.nome.trim(), cns, ativo: l.ativo }).returning();
    if (!l.ativo) r.inativos++;
    r.novos++;
    for (const e of estabs) {
      const [a] = await db.select().from(acesso).where(and(eq(acesso.usuarioId, u.id), eq(acesso.estabelecimentoId, e.id)));
      if (!a) { await db.insert(acesso).values({ usuarioId: u.id, estabelecimentoId: e.id, perfil: "RECEPCAO" }); r.acessos++; }
    }
  }
  console.log(JSON.stringify(r));
}
main().finally(() => pool.end());
