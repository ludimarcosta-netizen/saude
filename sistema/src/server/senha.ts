import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const scryptAsync = (s: string, salt: Buffer): Promise<Buffer> =>
  new Promise((res, rej) => scrypt(s, salt, 64, (e, k) => (e ? rej(e) : res(k))));

export async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await scryptAsync(senha, salt)).toString("hex")}`;
}

/** Hash legado importado do sistema antigo (MD5 sem sal). Só para migração: é regravado em scrypt no primeiro login. */
export const ehHashLegado = (hash: string) => hash.startsWith("md5$");

export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  if (ehHashLegado(hash)) {
    const a = Buffer.from(hash.slice(4), "hex"), b = createHash("md5").update(senha, "utf8").digest();
    return a.length === b.length && timingSafeEqual(a, b);
  }
  const [alg, saltHex, keyHex] = hash.split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const esperado = Buffer.from(keyHex, "hex");
  const obtido = await scryptAsync(senha, Buffer.from(saltHex, "hex"));
  return esperado.length === obtido.length && timingSafeEqual(esperado, obtido);
}
