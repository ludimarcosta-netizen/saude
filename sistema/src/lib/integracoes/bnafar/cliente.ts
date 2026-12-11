// Cliente HTTP do SI-BNAFAR. Autenticação: POST /jwtauth/auth com Basic; as chamadas usam
// "Authorization: jwt <token>" (token_type devolvido = "jwt"; "Bearer" retorna 403 em qualquer rota).
export type Ambiente = "homologacao" | "producao";
const HOST: Record<Ambiente, string> = { homologacao: "servicoshm.saude.gov.br", producao: "servicos.saude.gov.br" };
export type Servico = "posicao-estoque" | "entrada" | "saida" | "dispensacao" | "avaliacao";

export async function autenticar(amb: Ambiente, usuario: string, senha: string, f: typeof fetch = fetch): Promise<string> {
  const r = await f(`https://${HOST[amb]}/jwtauth/auth`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${usuario}:${senha}`).toString("base64")}`, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`BNAFAR: login recusado (HTTP ${r.status})`);
  const j = (await r.json()) as { access_token?: string };
  if (!j.access_token) throw new Error("BNAFAR: resposta de login sem access_token");
  return j.access_token;
}

export async function enviar(amb: Ambiente, token: string, ibge: string, servico: Servico, corpo: unknown, f: typeof fetch = fetch) {
  const r = await f(`https://${HOST[amb]}/bnafar/produto/ibge/${ibge}/${servico}/`, {
    method: "POST",
    headers: { Authorization: `jwt ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(60_000),
  });
  const texto = await r.text();
  let json: unknown = null;
  try { json = JSON.parse(texto); } catch { /* resposta não JSON */ }
  return { status: r.status, ok: r.ok, json, texto: texto.slice(0, 2000) };
}
