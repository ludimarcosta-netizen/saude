import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { auditLog, usuario } from "@/db/schema";
import { consultarPaciente, type CidadaoRnds } from "@/lib/integracoes/rnds/consulta";
import { modoAtual } from "@/lib/integracoes/tipos";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

/** Consulta o cidadão na RNDS usando o CNS do profissional logado. A leitura é auditada (sem gravar os dados retornados). */
export async function buscarCidadaoNaRnds(db: Db, ator: Ator, idPaciente: string): Promise<CidadaoRnds | null> {
  exigir(ator.perfil, "cidadao:ler");
  const modo = modoAtual();
  if (modo === "mock") throw new Error("Consulta à RNDS indisponível em modo mock (INTEGRACOES_MODO=homologacao ou producao)");
  const [prof] = await db.select().from(usuario).where(eq(usuario.id, ator.usuarioId));
  if (!prof?.cns) throw new Error("Seu usuário não tem CNS cadastrado: necessário para consultar a RNDS");
  const r = await consultarPaciente(modo, idPaciente, prof.cns);
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "rnds_consulta", entidadeId: ator.usuarioId, acao: "LEITURA", depois: { encontrado: !!r, tipo: idPaciente.length === 15 ? "CNS" : "CPF" } });
  return r;
}
