// Reaplica o histórico de unificação de cadastros do SIGSS (JSONL de scripts/legado/extrair-unificacoes.py, fora do repositório) usando a
// mesma função auditada e reversível da tela (unificarCadastros): cada unificação fica em `unificacao_cidadao` e pode ser desfeita.
// Casa cada lado por CPF/CNS e, na falta, por nome + nascimento (+ mãe quando há). Só aplica quando os dois lados resolvem para UM cadastro
// ativo e distinto; ambíguo, não encontrado ou já unificado fica de fora. Ordem cronológica (cadeias A→B→C). Prévia por padrão.
// Uso: DATABASE_URL=<banco> npx tsx scripts/migrar-unificacoes.ts <arquivo.jsonl> [--aplicar]
import { readFileSync } from "node:fs";
import { and, eq, isNull } from "drizzle-orm";
import { db, pool } from "../../sistema/src/db/client";
import { acesso, cidadao, usuario } from "../../sistema/src/db/schema";
import { unificarCadastros } from "../../sistema/src/server/unificacao";

type P = { quando: string; cpfNovo: string | null; cpfAntigo: string | null; cnsNovo: string | null; cnsAntigo: string | null; nomeNovo: string | null; nomeAntigo: string | null; nascNovo: string | null; nascAntigo: string | null; maeNovo: string | null; maeAntigo: string | null };
const [arquivo, flag] = process.argv.slice(2);
if (!arquivo) throw new Error("Informe o arquivo .jsonl");
const nm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().split(/\s+/).filter(Boolean).join(" ");

async function main() {
  const pares = readFileSync(arquivo, "utf8").split(/\r?\n/).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l.replaceAll("\\\\", "\\")) as P).sort((a, b) => a.quando.localeCompare(b.quando));
  const [adm] = await db.select({ id: usuario.id, estab: acesso.estabelecimentoId }).from(usuario).innerJoin(acesso, eq(acesso.usuarioId, usuario.id)).where(and(eq(usuario.login, "admin"), eq(acesso.perfil, "ADMIN"))).limit(1);
  if (!adm) throw new Error("Usuário admin com perfil ADMIN não encontrado");
  const ator = { usuarioId: adm.id, estabelecimentoId: adm.estab, perfil: "ADMIN" as const };
  const todos = await db.select({ id: cidadao.id, cpf: cidadao.cpf, cns: cidadao.cns, nome: cidadao.nome, nasc: cidadao.nascimento, mae: cidadao.nomeMae }).from(cidadao).where(isNull(cidadao.excluidoEm));
  const porCpf = new Map<string, string[]>(), porCns = new Map<string, string[]>(), porNome = new Map<string, { id: string; mae: string }[]>();
  const add = <K, V>(m: Map<K, V[]>, k: K, v: V) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  for (const c of todos) { if (c.cpf) add(porCpf, c.cpf, c.id); if (c.cns) add(porCns, c.cns, c.id); add(porNome, `${nm(c.nome)}|${c.nasc}`, { id: c.id, mae: nm(c.mae) }); }
  const achar = (cpf: string | null, cns: string | null, nome: string | null, nasc: string | null, mae: string | null) => {
    const s = new Set<string>([...(cpf ? porCpf.get(cpf) ?? [] : []), ...(cns ? porCns.get(cns) ?? [] : [])]);
    if (s.size) return s;
    if (nome && nasc) { const m = nm(mae); for (const x of porNome.get(`${nm(nome)}|${nasc.slice(0, 10)}`) ?? []) if (!m || !x.mae || x.mae === m) s.add(x.id); }
    return s;
  };
  const r = { pares: pares.length, aplicaveis: 0, aplicadas: 0, jaDeduplicados: 0, ambiguos: 0, naoEncontrados: 0, falhas: 0, registrosMovidos: 0 };
  const excluidos = new Set<string>();
  for (const p of pares) {
    const o = achar(p.cpfAntigo, p.cnsAntigo, p.nomeAntigo, p.nascAntigo, p.maeAntigo), n = achar(p.cpfNovo, p.cnsNovo, p.nomeNovo, p.nascNovo, p.maeNovo);
    const oa = [...o].filter((i) => !excluidos.has(i)), na = [...n].filter((i) => !excluidos.has(i));
    if (!oa.length || !na.length) { r.naoEncontrados++; continue; }
    if (oa.length === 1 && na.length === 1 && oa[0] === na[0]) { r.jaDeduplicados++; continue; }
    if (oa.length !== 1 || na.length !== 1) { r.ambiguos++; continue; }
    r.aplicaveis++;
    if (flag !== "--aplicar") continue;
    try {
      const u = await unificarCadastros(db, ator, { destinoId: na[0], origemId: oa[0], motivo: `Histórico do SIGSS (unificado em ${p.quando.slice(0, 10)})` });
      excluidos.add(oa[0]); r.aplicadas++; r.registrosMovidos += u.totalMovidos;
    } catch { r.falhas++; }
  }
  console.log(JSON.stringify({ modo: flag === "--aplicar" ? "aplicado" : "previa", ...r }));
}
main().finally(() => pool.end());
