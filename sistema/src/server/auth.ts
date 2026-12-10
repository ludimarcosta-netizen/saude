import { eq, isNull, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { acesso, estabelecimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { conferirSenha, ehHashLegado, hashSenha } from "./senha";
import { lerSessao, type Sessao } from "./sessao";

// Hash fictício para igualar o tempo de resposta quando o usuário não existe.
const HASH_FALSO = hashSenha("nao-existe");

export async function autenticar(login: string, senha: string) {
  const [u] = await db.select().from(usuario).where(and(eq(usuario.login, login.trim().toLowerCase()), isNull(usuario.excluidoEm)));
  const ok = await conferirSenha(senha, u?.senhaHash ?? (await HASH_FALSO));
  if (u && ok && u.ativo && ehHashLegado(u.senhaHash)) await db.update(usuario).set({ senhaHash: await hashSenha(senha) }).where(eq(usuario.id, u.id)); // migra MD5 → scrypt
  return u && ok && u.ativo ? u : null;
}

export async function acessosDoUsuario(usuarioId: string) {
  return db
    .select({ id: acesso.id, perfil: acesso.perfil, estabelecimentoId: estabelecimento.id, estabelecimento: estabelecimento.nome })
    .from(acesso)
    .innerJoin(estabelecimento, eq(acesso.estabelecimentoId, estabelecimento.id))
    .where(and(eq(acesso.usuarioId, usuarioId), isNull(acesso.excluidoEm)));
}

export async function exigirSessao(): Promise<Sessao> {
  const s = await lerSessao();
  if (!s) redirect("/login");
  return s;
}
export const comoAtor = (s: Sessao): Ator => ({ usuarioId: s.usuarioId, estabelecimentoId: s.estabelecimentoId, perfil: s.perfil });
