import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { z } from "zod";
import { PERFIS, type Perfil } from "./rbac";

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
  tokenVersao: number;
}

export interface PreSessao {
  usuarioId: string;
  nome: string;
  tokenVersao: number;
}

const preSessaoPayloadSchema = z.object({
  typ: z.literal("pre_sessao"),
  usuarioId: z.uuid(),
  nome: z.string().min(1),
  tokenVersao: z.number().int().min(1),
});

const sessaoPayloadSchema = z.object({
  typ: z.literal("sessao"),
  usuarioId: z.uuid(),
  nome: z.string().min(1),
  estabelecimentoId: z.uuid(),
  perfil: z.enum(PERFIS),
  tokenVersao: z.number().int().min(1),
});

async function assinar(payload: Record<string, unknown>, exp: string): Promise<string> {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(exp).sign(chave());
}

export async function assinarTokenPreSessao(p: PreSessao): Promise<string> {
  return assinar({ typ: "pre_sessao", usuarioId: p.usuarioId, nome: p.nome, tokenVersao: p.tokenVersao }, "10m");
}

export async function assinarTokenSessao(s: Sessao): Promise<string> {
  return assinar({ typ: "sessao", usuarioId: s.usuarioId, nome: s.nome, estabelecimentoId: s.estabelecimentoId, perfil: s.perfil, tokenVersao: s.tokenVersao }, "8h");
}

export async function verificarTokenPreSessao(token: string): Promise<PreSessao | null> {
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    const parsed = preSessaoPayloadSchema.safeParse(payload);
    if (!parsed.success) return null;
    return { usuarioId: parsed.data.usuarioId, nome: parsed.data.nome, tokenVersao: parsed.data.tokenVersao };
  } catch {
    return null;
  }
}

export async function verificarTokenSessao(token: string): Promise<Sessao | null> {
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    const parsed = sessaoPayloadSchema.safeParse(payload);
    if (!parsed.success) return null;
    return {
      usuarioId: parsed.data.usuarioId,
      nome: parsed.data.nome,
      estabelecimentoId: parsed.data.estabelecimentoId,
      perfil: parsed.data.perfil,
      tokenVersao: parsed.data.tokenVersao,
    };
  } catch {
    return null;
  }
}

const opcoes = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

export async function criarPreSessao(usuarioId: string, nome: string, tokenVersao = 1): Promise<void> {
  (await cookies()).set(PRE, await assinarTokenPreSessao({ usuarioId, nome, tokenVersao }), opcoes(600));
}

export async function lerPreSessao(): Promise<PreSessao | null> {
  const t = (await cookies()).get(PRE)?.value;
  if (!t) return null;
  return verificarTokenPreSessao(t);
}

export async function criarSessao(s: Sessao): Promise<void> {
  const c = await cookies();
  c.set(NOME, await assinarTokenSessao(s), opcoes(8 * 3600));
  c.set(PRE, "", { ...opcoes(0), maxAge: 0 });
}

export async function lerSessao(): Promise<Sessao | null> {
  const t = (await cookies()).get(NOME)?.value;
  if (!t) return null;
  return verificarTokenSessao(t);
}

export async function encerrarSessao(): Promise<void> {
  const c = await cookies();
  c.set(NOME, "", { ...opcoes(0), maxAge: 0 });
  c.set(PRE, "", { ...opcoes(0), maxAge: 0 });
}
