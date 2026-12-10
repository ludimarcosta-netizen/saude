import { readFileSync } from "node:fs";
import https from "node:https";
import { CredenciaisAusentes } from "../tipos";
import { RNDS_HOSTS } from "./transporte";

export interface TokenRnds { accessToken: string; expiraEm: number /* epoch ms */ }

/**
 * Credencial mTLS (certificado ICP-Brasil A1 do estabelecimento, em .pfx).
 * Variáveis: RNDS_PFX_CAMINHO (arquivo .pfx) e RNDS_PFX_SENHA (valor) ou RNDS_PFX_SENHA_ARQUIVO (arquivo com a senha).
 * Observação: PFX emitidos com criptografia legada exigem Node com --openssl-legacy-provider.
 */
export function lerCredencial(env: Record<string, string | undefined> = process.env) {
  const caminho = env.RNDS_PFX_CAMINHO;
  const senha = env.RNDS_PFX_SENHA ?? (env.RNDS_PFX_SENHA_ARQUIVO ? readFileSync(env.RNDS_PFX_SENHA_ARQUIVO, "utf8").trim().split(/\s+/).at(-1) : undefined); // o arquivo pode ter um rótulo antes da senha: vale o último termo
  if (!caminho || !senha) throw new CredenciaisAusentes("RNDS (RNDS_PFX_CAMINHO e RNDS_PFX_SENHA)");
  return { pfx: readFileSync(caminho), passphrase: senha };
}

/** GET /api/token com certificado de cliente. Nunca registra token nem senha. */
export function obterToken(modo: "homologacao" | "producao", cred: { pfx: Buffer; passphrase: string }, agora = Date.now()): Promise<TokenRnds> {
  const host = RNDS_HOSTS[modo].auth;
  return new Promise((resolve, reject) => {
    const req = https.request({ host, path: "/api/token", method: "GET", pfx: cred.pfx, passphrase: cred.passphrase, timeout: 30000, headers: { Accept: "application/json" } }, (res) => {
      let b = "";
      res.on("data", (c) => (b += c));
      res.on("end", () => {
        if (res.statusCode !== 200) return reject(new Error(`RNDS autenticação falhou: HTTP ${res.statusCode}`));
        try {
          const j = JSON.parse(b) as { access_token?: string; expires_in?: number };
          if (!j.access_token) throw new Error("sem access_token");
          resolve({ accessToken: j.access_token, expiraEm: agora + (j.expires_in ?? 1_800_000) });
        } catch { reject(new Error("RNDS autenticação: resposta inválida")); }
      });
    });
    req.on("timeout", () => req.destroy(new Error("RNDS autenticação: timeout")));
    req.on("error", reject);
    req.end();
  });
}
