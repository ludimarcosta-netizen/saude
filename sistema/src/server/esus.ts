import { randomUUID } from "node:crypto";
import { and, between, eq, isNull } from "drizzle-orm";
import { zipSync } from "fflate";
import type { Db } from "@/db/client";
import { atendimento, cidadao, estabelecimento, usuario } from "@/db/schema";
import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { dadoTransporteAtendimentoIndividual, validarFichaAtendimentoIndividual, type AtendimentoIndividualChild, type FichaAtendimentoIndividual } from "@/lib/integracoes/esus/atendimento-individual";
import { nomeArquivoEsus, type InstalacaoLedi } from "@/lib/integracoes/esus/ledi";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

// PROVISÓRIO: o atendimento ainda não registra a conduta; o PEC exige ao menos uma. 5 = "Alta do episódio" (confirmar na tabela de domínio do PEC).
const CONDUTA_PADRAO = 5;
// Sem CPF o PEC exige um código de justificativa (domínio LEDI). Só é enviado se o gestor configurar explicitamente o código.
const JUSTIFICATIVA_SEM_CPF = Number(process.env.ESUS_JUSTIFICATIVA_SEM_CPF) || 0;

const SEXO: Record<string, number> = { M: 0, F: 1, I: 4 }; // codificação do LEDI; conferir no PEC real
const turno = (d: Date) => { const h = (d.getUTCHours() + 21) % 24; return h < 12 ? 1 : h < 18 ? 2 : 3; }; // hora de Brasília

/** Gera um lote .zip de fichas de Atendimento Individual (LEDI) com os atendimentos FINALIZADOS do período, uma ficha por profissional/dia. */
export async function gerarLoteAtendimentoIndividual(db: Db, ator: Ator, p: { de: Date; ate: Date; ibge: string; instalacao: InstalacaoLedi; numLote?: number }) {
  exigir(ator.perfil, "faturamento:gerar");
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const linhas = await db
    .select({ a: atendimento, c: cidadao, u: usuario })
    .from(atendimento)
    .innerJoin(cidadao, eq(cidadao.id, atendimento.cidadaoId))
    .innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), eq(atendimento.status, "FINALIZADO"), isNull(atendimento.excluidoEm), between(atendimento.criadoEm, p.de, p.ate)));

  const pendencias: string[] = [];
  const grupos = new Map<string, { u: typeof usuario.$inferSelect; itens: AtendimentoIndividualChild[]; inicio: number }>();
  for (const { a, c, u } of linhas) {
    const rot = `Atendimento ${a.id.slice(0, 8)}`;
    if (!u.cns || !cnsValido(u.cns)) { pendencias.push(`${rot}: profissional ${u.login} sem CNS válido`); continue; }
    if (!u.cbo || !/^\d{6}$/.test(u.cbo)) { pendencias.push(`${rot}: profissional ${u.login} sem CBO`); continue; }
    // O PEC recusa CBO de cirurgião-dentista (2232xx) na ficha de Atendimento Individual: odontologia usa a ficha própria.
    if (u.cbo.startsWith("2232")) { pendencias.push(`${rot}: atendimento odontológico (CBO ${u.cbo}) exige a ficha de Atendimento Odontológico, ainda não gerada`); continue; }
    if (!a.cid10) { pendencias.push(`${rot}: sem CID-10 (o PEC exige ao menos um problema/condição)`); continue; }
    // Regra do PEC: com CPF válido identifica-se pelo CPF; o CNS só vale para quem não tem CPF.
    const usaCpf = !!c.cpf && cpfValido(c.cpf);
    if (!usaCpf && !(c.cns && cnsValido(c.cns))) { pendencias.push(`${rot}: paciente sem CNS/CPF válido`); continue; }
    if (!usaCpf && !JUSTIFICATIVA_SEM_CPF) { pendencias.push(`${rot}: paciente sem CPF; defina ESUS_JUSTIFICATIVA_SEM_CPF (código LEDI)`); continue; }
    const ini = a.criadoEm.getTime(), fim = Math.max(a.finalizadoEm?.getTime() ?? ini, ini);
    const dia = new Date(ini - 3 * 3600000).toISOString().slice(0, 10);
    const g = grupos.get(`${u.id}|${dia}`) ?? { u, itens: [], inicio: ini };
    g.inicio = Math.min(g.inicio, ini);
    g.itens.push({
      ...(usaCpf ? { cpfCidadao: c.cpf!, stCidadaoNaoPossuiCpf: false } : { cns: c.cns!, stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF }), condutas: [CONDUTA_PADRAO], numeroProntuario: c.id.slice(0, 8),
      dataNascimento: Date.parse(`${c.nascimento}T12:00:00Z`), localDeAtendimento: 1, sexo: SEXO[c.sexo] ?? 4, turno: turno(a.criadoEm), tipoAtendimento: a.agendamentoId ? 2 : 5,
      dataHoraInicialAtendimento: ini, dataHoraFinalAtendimento: fim, problemasCondicoes: [{ uuidProblema: randomUUID(), uuidEvolucaoProblema: randomUUID(), coSequencialEvolucao: 1, situacao: 0, cid10: a.cid10.replace(".", "").toUpperCase(), isAvaliado: true }],
    });
    grupos.set(`${u.id}|${dia}`, g);
  }

  const arquivos: Record<string, Uint8Array> = {};
  let fichas = 0;
  for (const g of grupos.values()) {
    for (let i = 0; i < g.itens.length; i += 99) {
      const itens = g.itens.slice(i, i + 99);
      const ficha: FichaAtendimentoIndividual = {
        uuidFicha: `${randomUUID()}-${String(estab.cnes).slice(-4)}`, tpCdsOrigem: 3,
        headerTransport: { lotacaoFormPrincipal: { profissionalCNS: g.u.cns!, cboCodigo_2002: g.u.cbo!, cnes: estab.cnes }, dataAtendimento: Math.min(...itens.map((x) => x.dataHoraInicialAtendimento)), codigoIbgeMunicipio: p.ibge },
        atendimentosIndividuais: itens,
      };
      const erros = validarFichaAtendimentoIndividual(ficha);
      if (erros.length) { pendencias.push(`Ficha de ${g.u.login}: ${erros.join("; ")}`); continue; }
      arquivos[nomeArquivoEsus(ficha.uuidFicha)] = dadoTransporteAtendimentoIndividual(ficha, p.instalacao, p.numLote ?? 0);
      fichas++;
    }
  }
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}
