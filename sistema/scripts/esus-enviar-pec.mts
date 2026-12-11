// Envia um lote .zip (fichas .esus) a um PEC pela API de recebimento (exemplo oficial ExemploEnvioApi).
// Uso: npx tsx scripts/esus-enviar-pec.mts <lote.zip> <url-pec> [arquivo-credencial]
// O arquivo de credencial tem duas linhas: "Usuário: ..." e "Senha: ...". Nada é impresso.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";

// Achata o JSON de erros do PEC em "campo: mensagem" únicos (a árvore repete níveis de lista).
function resumirErros(status: number, corpo: string): string[] {
  try {
    const out = new Set<string>();
    const andar = (o: unknown, caminho: string) => {
      if (typeof o === "string") { out.add(`${caminho}: ${o}`); return; }
      if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) andar(v, /^\d+$/.test(k) ? caminho : k);
    };
    andar((JSON.parse(corpo) as { errosValidacao?: unknown }).errosValidacao, "");
    return [...out].map((m) => `${status} ${m.replace(/^: /, "")}`);
  } catch { return [`${status} ${corpo.replace(/\s+/g, " ").slice(0, 300)}`]; }
}
const [zip, base, credArq = join(homedir(), ".pec-credencial")] = process.argv.slice(2);
if (!zip || !base) throw new Error("Uso: esus-enviar-pec.mts <lote.zip> <url-pec> [credencial]");
const linhas = readFileSync(credArq, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const valor = (chave: RegExp) => linhas.find((l) => chave.test(l))?.replace(/^[^:]*:\s*/, "") ?? "";
const usuario = valor(/^usu/i), senha = valor(/^senha/i);
if (!usuario || !senha) throw new Error("Credencial inválida: esperado 'Usuário:' e 'Senha:'");

const form = new FormData(); form.set("usuario", usuario); form.set("senha", senha);
const login = await fetch(`${base}/api/recebimento/login`, { method: "POST", body: form });
console.log("login:", login.status);
if (login.status !== 200) { console.log((await login.text()).slice(0, 300)); process.exit(1); }
const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");

const arquivos = unzipSync(readFileSync(zip));
const r = { enviadas: 0, recusadas: 0, motivos: [] as string[] };
for (const [nome, bytes] of Object.entries(arquivos)) {
  const f = new FormData(); f.set("ficha", new Blob([bytes], { type: "application/octet-stream" }), nome);
  const res = await fetch(`${base}/api/v1/recebimento/ficha`, { method: "POST", body: f, headers: cookie ? { cookie } : {} });
  if (res.status === 201) r.enviadas++; else { r.recusadas++; r.motivos.push(...resumirErros(res.status, await res.text())); }
}
console.log(JSON.stringify({ total: Object.keys(arquivos).length, ...r, motivos: [...new Set(r.motivos)] }));
