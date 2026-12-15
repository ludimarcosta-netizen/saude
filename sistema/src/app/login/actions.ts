"use server";
import { and, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { usuario } from "@/db/schema";
import { acessosDoUsuario, autenticar, sessaoValidaNoBanco } from "@/server/auth";
import { verificarRateLimit } from "@/server/rate-limit";
import { encerrarPresenca, iniciarPresenca } from "@/server/presenca";
import type { Perfil } from "@/server/rbac";
import { criarPreSessao, criarSessao, encerrarSessao, lerPreSessao, lerSessao } from "@/server/sessao";

export interface EstadoForm {
  erro?: string;
}

async function ipRequisicao(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip") || "local";
}

export async function entrar(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const p = z.object({ login: z.string().min(1), senha: z.string().min(1) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Informe usuário e senha." };
  const ip = await ipRequisicao();
  const loginNorm = p.data.login.trim().toLowerCase();
  const rl = verificarRateLimit(`login:${ip}:${loginNorm}`, 10, 15 * 60_000);
  if (!rl.permitido) {
    return { erro: "Muitas tentativas de login. Aguarde alguns minutos." };
  }
  const u = await autenticar(p.data.login, p.data.senha);
  if (!u) return { erro: "Usuário ou senha inválidos." };
  const acessos = await acessosDoUsuario(u.id);
  if (acessos.length === 0) return { erro: "Usuário sem acesso a nenhum estabelecimento." };
  if (acessos.length === 1) {
    await iniciarPresenca(db, { usuarioId: u.id, estabelecimentoId: acessos[0].estabelecimentoId });
    await criarSessao({
      usuarioId: u.id,
      nome: u.nome,
      estabelecimentoId: acessos[0].estabelecimentoId,
      perfil: acessos[0].perfil as Perfil,
      tokenVersao: u.tokenVersao,
    });
    redirect("/");
  }
  await criarPreSessao(u.id, u.nome, u.tokenVersao);
  redirect("/login/escolher");
}

export async function escolher(fd: FormData): Promise<void> {
  const pre = await lerPreSessao();
  if (!pre) redirect("/login");
  const [u] = await db
    .select({ ativo: usuario.ativo, excluidoEm: usuario.excluidoEm, tokenVersao: usuario.tokenVersao })
    .from(usuario)
    .where(and(eq(usuario.id, pre.usuarioId), isNull(usuario.excluidoEm)));
  if (!u || !u.ativo || u.tokenVersao !== pre.tokenVersao) {
    await encerrarSessao();
    redirect("/login");
  }
  const id = String(fd.get("acesso"));
  const a = (await acessosDoUsuario(pre.usuarioId)).find((x) => x.id === id);
  if (!a) redirect("/login");
  const local = String(fd.get("local") ?? "").trim() || undefined;
  await iniciarPresenca(db, { usuarioId: pre.usuarioId, estabelecimentoId: a.estabelecimentoId, local });
  await criarSessao({
    usuarioId: pre.usuarioId,
    nome: pre.nome,
    estabelecimentoId: a.estabelecimentoId,
    perfil: a.perfil as Perfil,
    tokenVersao: u.tokenVersao,
  });
  redirect("/");
}

/** Volta à escolha de unidade/perfil sem pedir a senha de novo (a sessão atual já provou a identidade). */
export async function trocarUnidade(): Promise<void> {
  const s = await lerSessao();
  if (!s || !(await sessaoValidaNoBanco(db, s))) {
    await encerrarSessao();
    redirect("/login");
  }
  await encerrarPresenca(db, s.usuarioId);
  await criarPreSessao(s.usuarioId, s.nome, s.tokenVersao);
  redirect("/login/escolher");
}

export async function sair(): Promise<void> {
  const s = await lerSessao();
  if (s) await encerrarPresenca(db, s.usuarioId).catch(() => {});
  await encerrarSessao();
  redirect("/login");
}
