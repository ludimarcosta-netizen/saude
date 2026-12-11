"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { acessosDoUsuario, autenticar } from "@/server/auth";
import type { Perfil } from "@/server/rbac";
import { criarPreSessao, criarSessao, encerrarSessao, lerPreSessao, lerSessao } from "@/server/sessao";

export interface EstadoForm { erro?: string }

export async function entrar(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const p = z.object({ login: z.string().min(1), senha: z.string().min(1) }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: "Informe usuário e senha." };
  const u = await autenticar(p.data.login, p.data.senha);
  if (!u) return { erro: "Usuário ou senha inválidos." };
  const acessos = await acessosDoUsuario(u.id);
  if (acessos.length === 0) return { erro: "Usuário sem acesso a nenhum estabelecimento." };
  if (acessos.length === 1) {
    await criarSessao({ usuarioId: u.id, nome: u.nome, estabelecimentoId: acessos[0].estabelecimentoId, perfil: acessos[0].perfil as Perfil });
    redirect("/");
  }
  await criarPreSessao(u.id, u.nome);
  redirect("/login/escolher");
}

export async function escolher(fd: FormData): Promise<void> {
  const pre = await lerPreSessao();
  if (!pre) redirect("/login");
  const id = String(fd.get("acesso"));
  const a = (await acessosDoUsuario(pre.usuarioId)).find((x) => x.id === id); // revalida no servidor
  if (!a) redirect("/login");
  await criarSessao({ usuarioId: pre.usuarioId, nome: pre.nome, estabelecimentoId: a.estabelecimentoId, perfil: a.perfil as Perfil });
  redirect("/");
}

/** Volta à escolha de unidade/perfil sem pedir a senha de novo (a sessão atual já provou a identidade). */
export async function trocarUnidade(): Promise<void> {
  const s = await lerSessao();
  if (!s) redirect("/login");
  await criarPreSessao(s.usuarioId, s.nome);
  redirect("/login/escolher");
}

export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect("/login");
}
