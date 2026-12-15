import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, type Db } from "@/db/client";
import { acesso, estabelecimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { tocarPresenca } from "./presenca";
import { conferirSenha, ehHashLegado, hashSenha } from "./senha";
import { lerSessao, type Sessao } from "./sessao";

// Hash fictício para igualar o tempo de resposta quando o usuário não existe ou usa MD5 legado.
const HASH_FALSO = hashSenha("nao-existe");

export async function autenticar(login: string, senha: string) {
  const [u] = await db.select().from(usuario).where(and(eq(usuario.login, login.trim().toLowerCase()), isNull(usuario.excluidoEm)));
  const ok = await conferirSenha(senha, u?.senhaHash ?? (await HASH_FALSO));
  if (u && ehHashLegado(u.senhaHash)) {
    // Executa scrypt fictício para mitigar oráculo de tempo entre hashes MD5 legados e scrypt
    await conferirSenha(senha, await HASH_FALSO);
  }
  if (u && ok && u.ativo && ehHashLegado(u.senhaHash)) {
    await db.update(usuario).set({ senhaHash: await hashSenha(senha), atualizadoEm: new Date() }).where(eq(usuario.id, u.id));
  }
  return u && ok && u.ativo ? u : null;
}

export async function acessosDoUsuario(usuarioId: string, conn: Db = db) {
  return conn
    .select({ id: acesso.id, perfil: acesso.perfil, estabelecimentoId: estabelecimento.id, estabelecimento: estabelecimento.nome })
    .from(acesso)
    .innerJoin(usuario, eq(acesso.usuarioId, usuario.id))
    .innerJoin(estabelecimento, eq(acesso.estabelecimentoId, estabelecimento.id))
    .where(
      and(
        eq(acesso.usuarioId, usuarioId),
        isNull(acesso.excluidoEm),
        eq(usuario.ativo, true),
        isNull(usuario.excluidoEm),
        isNull(estabelecimento.excluidoEm),
      ),
    );
}

export async function sessaoValidaNoBanco(conn: Db, s: Pick<Sessao, "usuarioId" | "tokenVersao">): Promise<boolean> {
  const [u] = await conn
    .select({ ativo: usuario.ativo, excluidoEm: usuario.excluidoEm, tokenVersao: usuario.tokenVersao })
    .from(usuario)
    .where(eq(usuario.id, s.usuarioId));
  return !!u && u.ativo && u.excluidoEm === null && u.tokenVersao === s.tokenVersao;
}

export async function exigirSessao(): Promise<Sessao> {
  const s = await lerSessao();
  if (!s) redirect("/login");
  if (!(await sessaoValidaNoBanco(db, s))) redirect("/login");
  await tocarPresenca(db, s.usuarioId, s.estabelecimentoId).catch(() => {});
  return s;
}

export const comoAtor = (s: Sessao): Ator => ({ usuarioId: s.usuarioId, estabelecimentoId: s.estabelecimentoId, perfil: s.perfil });
