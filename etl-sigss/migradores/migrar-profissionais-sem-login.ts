// Cadastra, como INATIVOS e SEM ACESSO, os profissionais do SIGSS que aparecem no histórico (atividades coletivas, planos odontológicos)
// mas não têm usuário aqui (nunca tiveram login). Servem só para vincular o histórico ao profissional: senha_hash inválido
// ("!sem-acesso", nunca confere), ativo=false e nenhuma linha em `acesso`. Reativar/dar perfil é decisão do administrador.
// Entrada: JSONL/TSV extraído fora do repositório com linhas "cns|nome|ativo" (saída do psql). Prévia por padrão; --aplicar grava. Idempotente (por CNS).
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-profissionais-sem-login.ts <arquivo.txt> [--aplicar]
import { readFileSync } from "node:fs";
import { db, pool } from "../../sistema/src/db/client";
import { usuario } from "../../sistema/src/db/schema";
import { cnsValido } from "../../sistema/src/lib/domain/cns";

const [arquivo, flag] = process.argv.slice(2);
if (!arquivo) throw new Error("Informe o arquivo");

async function main() {
  const existentes = await db.select({ cns: usuario.cns, login: usuario.login }).from(usuario);
  const porCns = new Set(existentes.map((u) => u.cns).filter(Boolean));
  const logins = new Set(existentes.map((u) => u.login));
  const r = { lidos: 0, novos: 0, jaExistiam: 0, cnsInvalido: 0, semNome: 0 };
  for (const l of readFileSync(arquivo, "utf8").split(/\r?\n/)) {
    const [cns, nome] = l.split("|").map((x) => x?.trim());
    if (!cns || !/^\d{15}$/.test(cns)) continue; // cabeçalho/rodapé do psql
    r.lidos++;
    if (!cnsValido(cns)) { r.cnsInvalido++; continue; }
    if (!nome) { r.semNome++; continue; }
    if (porCns.has(cns)) { r.jaExistiam++; continue; }
    const login = `legado-${cns}`;
    if (logins.has(login)) { r.jaExistiam++; continue; }
    if (flag === "--aplicar") await db.insert(usuario).values({ login, senhaHash: "!sem-acesso", nome, cns, ativo: false });
    porCns.add(cns); logins.add(login); r.novos++;
  }
  console.log(JSON.stringify({ modo: flag === "--aplicar" ? "aplicado" : "previa", ...r }));
}
main().finally(() => pool.end());
