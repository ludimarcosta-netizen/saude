import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Perfil } from "./rbac";

const NOME = "sessao";
const PRE = "pre_sessao";

function chave(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET ausente ou curto (mín. 32 caracteres)");
  return new TextEncoder().encode(s);
}

export interface Sessao {
  usuarioId: string;
  nome: string;
  estabelecimentoId: string;
  perfil: Perfil;
}

async function assinar(payload: Record<string, unknown>, exp: string): Promise<string> {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(exp).sign(chave());
}

const opcoes = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

export async function criarPreSessao(usuarioId: string, nome: string): Promise<void> {
  (await cookies()).set(PRE, await assinar({ usuarioId, nome }, "10m"), opcoes(600));
}

export async function lerPreSessao(): Promise<{ usuarioId: string; nome: string } | null> {
  const t = (await cookies()).get(PRE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, chave());
    return { usuarioId: String(payload.usuarioId), nome: String(payload.nome) };
  } catch {
    return null;
  }
}

export async function criarSessao(s: Sessao): Promise<void> {
  const c = await cookies();
  c.set(NOME, await assinar({ ...s }, "8h"), opcoes(8 * 3600));
  c.set(PRE, "", { ...opcoes(0), maxAge: 0 });
}

export async function lerSessao(): Promise<Sessao | null> {
  const t = (await cookies()).get(NOME)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, chave());
    return {
      usuarioId: String(payload.usuarioId),
      nome: String(payload.nome),
      estabelecimentoId: String(payload.estabelecimentoId),
      perfil: payload.perfil as Perfil,
    };
  } catch {
    return null;
  }
}

export async function encerrarSessao(): Promise<void> {
  const c = await cookies();
  c.set(NOME, "", { ...opcoes(0), maxAge: 0 });
  c.set(PRE, "", { ...opcoes(0), maxAge: 0 });
}
