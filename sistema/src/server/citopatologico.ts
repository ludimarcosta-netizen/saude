import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { auditLog, cidadao, estabelecimento, usuario } from "@/db/schema";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

/** Dados para a Requisição de Exame Citopatológico do Colo do Útero (formulário padronizado do SISCAN, SIGSS "fichaCitopato"): paciente, unidade e quem solicita; a anamnese e a inspeção do colo vão em branco. */
export async function requisicaoCitopatologico(db: Db, ator: Ator, cidadaoId: string) {
  exigir(ator.perfil, "prontuario:escrever");
  z.uuid().parse(cidadaoId);
  const [x] = await db.select({ nome: cidadao.nome, nomeMae: cidadao.nomeMae, nascimento: cidadao.nascimento, sexo: cidadao.sexo, cns: cidadao.cns, cpf: cidadao.cpf, telefone: cidadao.telefone,
      logradouro: cidadao.logradouro, numero: cidadao.numero, bairro: cidadao.bairro, racaCor: cidadao.racaCor, unidade: estabelecimento.nome, cnes: estabelecimento.cnes })
    .from(cidadao).innerJoin(estabelecimento, eq(estabelecimento.id, ator.estabelecimentoId)).where(and(eq(cidadao.id, cidadaoId), isNull(cidadao.excluidoEm), eq(cidadao.ativo, true)));
  if (!x) throw new Error("Paciente não encontrada ou inativa");
  if (x.sexo !== "F") throw new Error("O exame citopatológico do colo do útero é para pacientes do sexo feminino");
  const [prof] = await db.select({ nome: usuario.nome, cns: usuario.cns, cbo: usuario.cbo }).from(usuario).where(eq(usuario.id, ator.usuarioId));
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "cidadao", entidadeId: cidadaoId, acao: "LEITURA", depois: { impresso: "citopatologico" } });
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const [ny, nm, nd] = x.nascimento.split("-").map(Number), [hy, hm, hd] = hoje.split("-").map(Number);
  const idade = hy - ny - (hm < nm || (hm === nm && hd < nd) ? 1 : 0);
  return { ...x, idade, hoje, profissional: prof ?? { nome: "—", cns: null, cbo: null } };
}
