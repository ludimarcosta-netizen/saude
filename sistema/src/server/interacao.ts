import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, interacaoUsuario, listaEspera, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

export const TIPOS_INTERACAO = { CONSULTA: "Consulta", EXAME: "Exame", LISTA_ESPERA: "Lista de espera" } as const;
export const interacaoSchema = z.object({
  cidadaoId: z.uuid("Escolha o paciente"),
  tipo: z.enum(["CONSULTA", "EXAME", "LISTA_ESPERA"], { message: "Escolha o tipo de interação" }),
  observacao: z.string().trim().min(3, "Descreva a interação").max(1000),
  listaEsperaId: z.preprocess((v) => (v === "" || v == null ? undefined : v), z.uuid().optional()),
});
const carimbo = (d: Date) => d.toISOString().replace(/\D/g, "").slice(0, 14); // aaaammddhhmmss, como o protocolo do SIGSS

export async function registrarInteracao(db: Db, ator: Ator, entrada: z.input<typeof interacaoSchema>) {
  exigir(ator.perfil, "cidadao:escrever");
  const d = interacaoSchema.parse(entrada);
  const [c] = await db.select({ ativo: cidadao.ativo }).from(cidadao).where(and(eq(cidadao.id, d.cidadaoId), isNull(cidadao.excluidoEm)));
  if (!c || !c.ativo) throw new Error("Cidadão inativo ou inexistente");
  if (d.listaEsperaId) {
    const [l] = await db.select({ c: listaEspera.cidadaoId }).from(listaEspera).where(and(eq(listaEspera.id, d.listaEsperaId), eq(listaEspera.estabelecimentoId, ator.estabelecimentoId)));
    if (!l || l.c !== d.cidadaoId) throw new Error("Item da lista de espera não pertence a este paciente");
  }
  for (let i = 0; i < 5; i++) { // protocolo único: em colisão (duas gravações no mesmo segundo) tenta o próximo
    const protocolo = `${carimbo(new Date(Date.now() + i * 1000))}${String(Math.floor(Math.random() * 1000)).padStart(3, "0")}`;
    try {
      const [x] = await db.insert(interacaoUsuario).values({ ...d, listaEsperaId: d.listaEsperaId ?? null, protocolo, estabelecimentoId: ator.estabelecimentoId, registradoPorId: ator.usuarioId }).returning();
      await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "interacao_usuario", entidadeId: x.id, acao: "INCLUSAO", depois: { tipo: d.tipo, protocolo } });
      return x;
    } catch (e) {
      const cod = (e as { code?: string; cause?: { code?: string } }).code ?? (e as { cause?: { code?: string } }).cause?.code;
      if (cod !== "23505" || i === 4) throw e;
    }
  }
  throw new Error("Não foi possível gerar o protocolo");
}

export async function interacoesDoCidadao(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "cidadao:ler");
  z.uuid().parse(cidadaoId);
  const l = await db.select({ i: interacaoUsuario, por: usuario.nome }).from(interacaoUsuario).innerJoin(usuario, eq(usuario.id, interacaoUsuario.registradoPorId))
    .where(and(eq(interacaoUsuario.cidadaoId, cidadaoId), isNull(interacaoUsuario.excluidoEm))).orderBy(desc(interacaoUsuario.criadoEm)).limit(200);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "interacao_usuario", entidadeId: cidadaoId, acao: "LEITURA" });
  return l;
}
