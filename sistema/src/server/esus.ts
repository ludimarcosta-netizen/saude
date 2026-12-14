import { createHash, randomUUID } from "node:crypto";
import { and, between, eq, inArray, isNull } from "drizzle-orm";
import { zipSync } from "fflate";
import type { Db } from "@/db/client";
import { inePorProfissional } from "./territorio";
import { atividadeColetiva, atividadeColetivaParticipante, auditLog, consumoAlimentar, atendimento, atendimentoDiagnostico, cidadao, domicilio, visitaDomiciliar, estabelecimento, familia, familiaMembro, triagem, usuario } from "@/db/schema";
import { cnsValido } from "@/lib/domain/cns";
import { cpfValido } from "@/lib/domain/cpf";
import { formatarDataNoFuso, horaNoFuso, instanteNoFuso } from "@/lib/domain/data-hora";
import { dadoTransporteAtendimentoIndividual, validarFichaAtendimentoIndividual, type AtendimentoIndividualChild, type Medicoes, type FichaAtendimentoIndividual } from "@/lib/integracoes/esus/atendimento-individual";
import { dadoTransporteVisitaDomiciliar, validarFichaVisitaDomiciliar, type FichaVisitaDomiciliar, type VisitaChild } from "@/lib/integracoes/esus/visita-domiciliar";
import { MOTIVO_VISITA_LEDI, separarTipoLogradouro, TIPO_ENDERECO_LOGRADOURO, UF_DNE } from "@/lib/integracoes/esus/dominios";
import { dadoTransporteCadastroDomiciliar, validarFichaCadastroDomiciliar, type FichaCadastroDomiciliar } from "@/lib/integracoes/esus/cadastro-domiciliar";
import { dadoTransporteCadastroIndividual, validarFichaCadastroIndividual, type FichaCadastroIndividual } from "@/lib/integracoes/esus/cadastro-individual";
import { dadoTransporteAtendimentoOdonto, validarFichaAtendimentoOdonto, type AtendimentoOdontoChild, type FichaAtendimentoOdonto } from "@/lib/integracoes/esus/atendimento-odonto";
import { dadoTransporteConsumoAlimentar, validarFichaConsumoAlimentar, type FichaConsumoAlimentar } from "@/lib/integracoes/esus/consumo-alimentar";
import { ATIVIDADE_TIPO_AVALIACAO_PROCEDIMENTO_COLETIVO, PRATICA_OUTRO_PROCEDIMENTO_COLETIVO, dadoTransporteAtividadeColetiva, derivarDeMarcadores, validarFichaAtividadeColetiva, type FichaAtividadeColetiva, type ParticipanteAtividade } from "@/lib/integracoes/esus/atividade-coletiva";
import { nomeArquivoEsus, type InstalacaoLedi } from "@/lib/integracoes/esus/ledi";
import type { Ator } from "./cidadao";
import { exigir } from "./rbac";

// Sem CPF o PEC exige um código de justificativa (domínio LEDI). Só é enviado se o gestor configurar explicitamente o código.
const JUSTIFICATIVA_SEM_CPF = Number(process.env.ESUS_JUSTIFICATIVA_SEM_CPF) || 0;
/** Instante do atendimento de uma ficha sem hora registrada: meio-dia de Brasília, mas nunca no futuro (o PEC recusa; vale para registros de hoje feitos antes do meio-dia). */
export const horaAtendimento = (dia: string, agora: Date) => Math.min(instanteNoFuso(dia, "12:00:00").getTime(), agora.getTime() - 60_000);

// PROVISÓRIO: tipo de consulta odontológica (domínio LEDI); 1 = primeira consulta odontológica programática. Confirmar no PEC.
const TIPO_CONSULTA_ODONTO_PADRAO = 1;
// O PEC exige as listas de encaminhamento e de vigilância em saúde bucal (valores 1–6 aceitos na vigilância, todos são achados clínicos).
// Como o prontuário ainda não registra esses dados, o sistema NÃO inventa valor: a ficha odontológica só sai quando o gestor
// configura ESUS_ENCAM_ODONTO e ESUS_VIGILANCIA_BUCAL (uso de teste); senão o atendimento fica como pendência.
const ENCAM_ODONTO = Number(process.env.ESUS_ENCAM_ODONTO) || 0;
const VIGILANCIA_BUCAL = Number(process.env.ESUS_VIGILANCIA_BUCAL) || 0;

const SEXO: Record<string, number> = { M: 0, F: 1, I: 4 }; // codificação do LEDI; conferir no PEC real
const turno = (d: Date) => { const h = horaNoFuso(d); return h < 12 ? 1 : h < 18 ? 2 : 3; };

/** Gera um lote .zip de fichas LEDI com os atendimentos FINALIZADOS do período, uma ficha por profissional/dia: Atendimento Individual e, para cirurgião-dentista (CBO 2232xx), Atendimento Odontológico. */
export async function gerarLoteAtendimentoIndividual(db: Db, ator: Ator, p: { de: Date; ate: Date; ibge: string; instalacao: InstalacaoLedi; numLote?: number }) {
  exigir(ator.perfil, "faturamento:gerar");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "esus_lote_atendimentoindividual", entidadeId: ator.estabelecimentoId, acao: "LEITURA" }); // exporta dados pessoais e clínicos
  const ines = await inePorProfissional(db, ator.estabelecimentoId); // INE da equipe ativa de cada profissional (cabeçalho das fichas)
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const linhas = await db
    .select({ a: atendimento, c: cidadao, u: usuario })
    .from(atendimento)
    .innerJoin(cidadao, eq(cidadao.id, atendimento.cidadaoId))
    .innerJoin(usuario, eq(usuario.id, atendimento.profissionalId))
    .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), eq(atendimento.status, "FINALIZADO"), isNull(atendimento.excluidoEm), between(atendimento.criadoEm, p.de, p.ate)));

  // Diagnósticos adicionais (CIDs além do principal) dos atendimentos do período.
  const cidsExtras = new Map<string, string[]>();
  for (const d of await db.select({ id: atendimentoDiagnostico.atendimentoId, cid: atendimentoDiagnostico.cid10 }).from(atendimentoDiagnostico).innerJoin(atendimento, eq(atendimento.id, atendimentoDiagnostico.atendimentoId))
    .where(and(eq(atendimento.estabelecimentoId, ator.estabelecimentoId), eq(atendimento.status, "FINALIZADO"), isNull(atendimento.excluidoEm), between(atendimento.criadoEm, p.de, p.ate)))) {
    const l = cidsExtras.get(d.id) ?? []; l.push(d.cid); cidsExtras.set(d.id, l);
  }
  // Sinais vitais: usa a medida do mesmo cidadão e unidade mais próxima do início do atendimento, em até 12 h.
  const medidas = new Map<string, (typeof triagem.$inferSelect)[]>();
  for (const t of await db.select().from(triagem).where(and(eq(triagem.estabelecimentoId, ator.estabelecimentoId), isNull(triagem.excluidoEm), between(triagem.medidaEm, new Date(p.de.getTime() - 12 * 3600000), new Date(p.ate.getTime() + 12 * 3600000))))) {
    const l = medidas.get(t.cidadaoId) ?? []; l.push(t); medidas.set(t.cidadaoId, l);
  }
  const medicoesDe = (cid: string, ini: number): Medicoes | undefined => {
    const t = (medidas.get(cid) ?? []).filter((x) => Math.abs(x.medidaEm.getTime() - ini) <= 12 * 3600000).sort((a, b) => Math.abs(a.medidaEm.getTime() - ini) - Math.abs(b.medidaEm.getTime() - ini))[0];
    if (!t) return undefined;
    const m: Medicoes = {};
    if (t.paSistolica && t.paDiastolica) { m.pressaoArterialSistolica = t.paSistolica; m.pressaoArterialDiastolica = t.paDiastolica; }
    if (t.frequenciaCardiaca) m.frequenciaCardiaca = t.frequenciaCardiaca;
    if (t.frequenciaRespiratoria) m.frequenciaRespiratoria = t.frequenciaRespiratoria;
    if (t.temperaturaC) m.temperatura = Number(t.temperaturaC);
    if (t.saturacaoO2) m.saturacaoO2 = t.saturacaoO2;
    if (t.pesoKg) m.peso = Number(t.pesoKg);
    if (t.alturaCm) m.altura = Number(t.alturaCm);
    if (t.perimetroCefalicoCm) m.perimetroCefalico = Number(t.perimetroCefalicoCm);
    // Glicemia capilar só é enviada com o tipo (o PEC exige: 0 jejum, 1 pós-prandial, 2 pré-prandial, 3 não especificado); registros antigos sem tipo ficam de fora.
    if (t.glicemia && t.glicemiaTipo !== null && t.glicemiaTipo !== undefined) { m.glicemiaCapilar = t.glicemia; m.tipoGlicemiaCapilar = t.glicemiaTipo; }
    return Object.keys(m).length ? m : undefined;
  };
  const pendencias: string[] = [];
  const grupos = new Map<string, { u: typeof usuario.$inferSelect; itens: AtendimentoIndividualChild[]; inicio: number }>();
  const gruposOdonto = new Map<string, { u: typeof usuario.$inferSelect; itens: AtendimentoOdontoChild[] }>();
  for (const { a, c, u } of linhas) {
    const rot = `Atendimento ${a.id.slice(0, 8)}`;
    if (!u.cns || !cnsValido(u.cns)) { pendencias.push(`${rot}: profissional ${u.login} sem CNS válido`); continue; }
    if (!u.cbo || !/^\d{6}$/.test(u.cbo)) { pendencias.push(`${rot}: profissional ${u.login} sem CBO`); continue; }
    // O PEC recusa CBO de cirurgião-dentista (2232xx) na ficha de Atendimento Individual: odontologia usa a ficha própria.
    const odonto = u.cbo.startsWith("2232");
    const encam = a.encaminhamentosOdonto?.length ? a.encaminhamentosOdonto : ENCAM_ODONTO ? [ENCAM_ODONTO] : [];
    const vigil = a.vigilanciaBucal?.length ? a.vigilanciaBucal : VIGILANCIA_BUCAL ? [VIGILANCIA_BUCAL] : [];
    if (odonto && !(encam.length && vigil.length)) { pendencias.push(`${rot}: atendimento odontológico sem encaminhamento e vigilância em saúde bucal registrados (preencha no atendimento; ESUS_ENCAM_ODONTO e ESUS_VIGILANCIA_BUCAL só para teste)`); continue; }
    if (!odonto && !a.condutaEsus) { pendencias.push(`${rot}: conduta não registrada no atendimento`); continue; }
    if (!a.cid10 && !a.ciaps?.length) { pendencias.push(`${rot}: sem CID-10 nem CIAP-2 (o PEC exige ao menos um problema/condição)`); continue; }
    // Regra do PEC: com CPF válido identifica-se pelo CPF; o CNS só vale para quem não tem CPF.
    const usaCpf = !!c.cpf && cpfValido(c.cpf);
    if (!usaCpf && !(c.cns && cnsValido(c.cns))) { pendencias.push(`${rot}: paciente sem CNS/CPF válido`); continue; }
    if (!usaCpf && !JUSTIFICATIVA_SEM_CPF) { pendencias.push(`${rot}: paciente sem CPF; defina ESUS_JUSTIFICATIVA_SEM_CPF (código LEDI)`); continue; }
    const ini = a.criadoEm.getTime(), fim = Math.max(a.finalizadoEm?.getTime() ?? ini, ini);
    const dia = formatarDataNoFuso(new Date(ini));
    const identificacao = usaCpf ? { cpfCidadao: c.cpf!, stCidadaoNaoPossuiCpf: false } : { stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF };
    const cidsDoAtendimento = [...new Set([...(a.cid10 ? [a.cid10.replace(".", "").toUpperCase()] : []), ...(cidsExtras.get(a.id) ?? [])])].slice(0, 20);
    const problemas = [...cidsDoAtendimento.map((cid10) => ({ uuidProblema: randomUUID(), uuidEvolucaoProblema: randomUUID(), coSequencialEvolucao: 1, situacao: 0, cid10, isAvaliado: true })),
      ...(a.ciaps ?? []).map((ciap) => ({ uuidProblema: randomUUID(), uuidEvolucaoProblema: randomUUID(), coSequencialEvolucao: 1, situacao: 0, ciap, isAvaliado: true }))];
    if (odonto) {
      const go = gruposOdonto.get(`${u.id}|${dia}`) ?? { u, itens: [] };
      go.itens.push({
        ...identificacao, ...(usaCpf ? {} : { cnsCidadao: c.cns! }), numProntuario: c.id.slice(0, 8), dtNascimento: Date.parse(`${c.nascimento}T12:00:00Z`), gestante: a.gestante, necessidadesEspeciais: a.necessidadesEspeciais,
        localAtendimento: 1, tipoAtendimento: a.agendamentoId ? 2 : 5, tiposConsultaOdonto: [TIPO_CONSULTA_ODONTO_PADRAO], tiposEncamOdonto: encam, tiposVigilanciaSaudeBucal: vigil, procedimentosRealizados: a.procedimento ? [{ coMsProcedimento: a.procedimento, quantidade: 1 }] : undefined,
        sexo: SEXO[c.sexo] ?? 4, turno: turno(a.criadoEm), dataHoraInicialAtendimento: ini, dataHoraFinalAtendimento: fim, problemasCondicoes: problemas,
      });
      gruposOdonto.set(`${u.id}|${dia}`, go);
      continue;
    }
    const g = grupos.get(`${u.id}|${dia}`) ?? { u, itens: [], inicio: ini };
    g.inicio = Math.min(g.inicio, ini);
    g.itens.push({
      ...(usaCpf ? { cpfCidadao: c.cpf!, stCidadaoNaoPossuiCpf: false } : { cns: c.cns!, stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF }), condutas: [a.condutaEsus!], medicoes: medicoesDe(c.id, ini), numeroProntuario: c.id.slice(0, 8),
      dataNascimento: Date.parse(`${c.nascimento}T12:00:00Z`), localDeAtendimento: 1, sexo: SEXO[c.sexo] ?? 4, turno: turno(a.criadoEm), tipoAtendimento: a.agendamentoId ? 2 : 5,
      dataHoraInicialAtendimento: ini, dataHoraFinalAtendimento: fim, problemasCondicoes: problemas,
    });
    grupos.set(`${u.id}|${dia}`, g);
  }

  /** UUID estável: o mesmo conteúdo gera a mesma ficha, então regerar o período não duplica no PEC. */
  const uuidEstavel = (cnes: string, conteudo: unknown) => { const h = createHash("sha1").update(JSON.stringify(conteudo)).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}-${String(cnes).slice(-4)}`; };
  const arquivos: Record<string, Uint8Array> = {};
  let fichas = 0;
  for (const g of grupos.values()) {
    for (let i = 0; i < g.itens.length; i += 99) {
      const itens = g.itens.slice(i, i + 99);
      const ficha: FichaAtendimentoIndividual = {
        uuidFicha: uuidEstavel(estab.cnes, itens), tpCdsOrigem: 3,
        headerTransport: { lotacaoFormPrincipal: { profissionalCNS: g.u.cns!, cboCodigo_2002: g.u.cbo!, cnes: estab.cnes, ...(ines.get(g.u.id) ? { ine: ines.get(g.u.id)! } : {}) }, dataAtendimento: Math.min(...itens.map((x) => x.dataHoraInicialAtendimento)), codigoIbgeMunicipio: p.ibge },
        atendimentosIndividuais: itens,
      };
      const erros = validarFichaAtendimentoIndividual(ficha);
      if (erros.length) { pendencias.push(`Ficha de ${g.u.login}: ${erros.join("; ")}`); continue; }
      arquivos[nomeArquivoEsus(ficha.uuidFicha)] = dadoTransporteAtendimentoIndividual(ficha, p.instalacao, p.numLote ?? 0);
      fichas++;
    }
  }
  for (const g of gruposOdonto.values()) {
    for (let i = 0; i < g.itens.length; i += 99) {
      const itens = g.itens.slice(i, i + 99);
      const ficha: FichaAtendimentoOdonto = {
        uuidFicha: uuidEstavel(estab.cnes, itens), tpCdsOrigem: 3,
        headerTransport: { lotacaoFormPrincipal: { profissionalCNS: g.u.cns!, cboCodigo_2002: g.u.cbo!, cnes: estab.cnes, ...(ines.get(g.u.id) ? { ine: ines.get(g.u.id)! } : {}) }, dataAtendimento: Math.min(...itens.map((x) => x.dataHoraInicialAtendimento)), codigoIbgeMunicipio: p.ibge },
        atendimentosOdontologicos: itens,
      };
      const erros = validarFichaAtendimentoOdonto(ficha);
      if (erros.length) { pendencias.push(`Ficha odontológica de ${g.u.login}: ${erros.join("; ")}`); continue; }
      arquivos[nomeArquivoEsus(ficha.uuidFicha)] = dadoTransporteAtendimentoOdonto(ficha, p.instalacao, p.numLote ?? 0);
      fichas++;
    }
  }
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}

/** Lote .zip de fichas de Cadastro Individual dos cidadãos com família ativa na unidade, assinadas pelo profissional (login) informado. Falta de dado obrigatório vira pendência; nada é inventado. */
export async function gerarLoteCadastroIndividual(db: Db, ator: Ator, p: { profissionalLogin: string; ibge: string; instalacao: InstalacaoLedi; numLote?: number; agora?: Date }) {
  exigir(ator.perfil, "faturamento:gerar");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "esus_lote_cadastroindividual", entidadeId: ator.estabelecimentoId, acao: "LEITURA" }); // exporta dados pessoais e clínicos
  const agora = p.agora ?? new Date();
  const ines = await inePorProfissional(db, ator.estabelecimentoId); // INE da equipe ativa de cada profissional (cabeçalho das fichas)
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const [u] = await db.select().from(usuario).where(eq(usuario.login, p.profissionalLogin.toLowerCase()));
  if (!u?.cns || !cnsValido(u.cns) || !u.cbo || !/^\d{6}$/.test(u.cbo)) throw new Error("Profissional sem CNS válido ou CBO");
  const linhas = await db
    .select({ c: cidadao, responsavel: familiaMembro.responsavel, familiaId: familiaMembro.familiaId })
    .from(familiaMembro)
    .innerJoin(familia, eq(familia.id, familiaMembro.familiaId))
    .innerJoin(domicilio, eq(domicilio.id, familia.domicilioId))
    .innerJoin(cidadao, eq(cidadao.id, familiaMembro.cidadaoId))
    .where(and(eq(domicilio.estabelecimentoId, ator.estabelecimentoId), eq(familia.ativa, true), isNull(familia.excluidoEm), isNull(cidadao.excluidoEm), eq(cidadao.ativo, true)));
  const resp = new Map<string, { cpf: string | null; cns: string | null }>();
  for (const l of linhas) if (l.responsavel) resp.set(l.familiaId, { cpf: l.c.cpf, cns: l.c.cns });
  const pendencias: string[] = [];
  const arquivos: Record<string, Uint8Array> = {};
  for (const { c, responsavel, familiaId } of linhas) {
    const rot = `Cidadão ${c.id.slice(0, 8)}`;
    if (!c.racaCor || !c.nacionalidade) { pendencias.push(`${rot}: sem raça/cor ou nacionalidade`); continue; }
    if (!c.nomeMae) { pendencias.push(`${rot}: sem nome da mãe`); continue; }
    const municipioNasc = c.municipioNascimentoIbge ?? (process.env.ESUS_MUNICIPIO_NASCIMENTO_PADRAO || undefined);
    if (!municipioNasc) { pendencias.push(`${rot}: sem município de nascimento`); continue; }
    const rua = c.situacaoRua ?? (process.env.ESUS_SITUACAO_RUA_PADRAO ? process.env.ESUS_SITUACAO_RUA_PADRAO === "1" : undefined);
    if (rua === undefined) { pendencias.push(`${rot}: situação de rua não informada`); continue; }
    const usaCpf = !!c.cpf && cpfValido(c.cpf);
    if (!usaCpf && !(c.cns && cnsValido(c.cns))) { pendencias.push(`${rot}: sem CNS/CPF válido`); continue; }
    if (!usaCpf && !JUSTIFICATIVA_SEM_CPF) { pendencias.push(`${rot}: sem CPF; defina ESUS_JUSTIFICATIVA_SEM_CPF`); continue; }
    const r = resp.get(familiaId);
    const uuidFicha = `${randomUUID()}-${String(estab.cnes).slice(-4)}`;
    const ficha: FichaCadastroIndividual = {
      uuid: uuidFicha, uuidFichaOriginadora: uuidFicha, tpCdsOrigem: 3, fichaAtualizada: false, statusTermoRecusaCadastroIndividualAtencaoBasica: false,
      emSituacaoDeRua: { statusSituacaoRua: rua }, informacoesSocioDemograficas: { statusDesejaInformarOrientacaoSexual: false, statusDesejaInformarIdentidadeGenero: false },
      headerTransport: { profissionalCNS: u.cns, cboCodigo_2002: u.cbo, cnes: estab.cnes, ...(ines.get(u.id) ? { ine: ines.get(u.id)! } : {}), dataAtendimento: agora.getTime(), codigoIbgeMunicipio: p.ibge },
      identificacaoUsuarioCidadao: {
        codigoIbgeMunicipioNascimento: municipioNasc, nomeCidadao: c.nome, dataNascimentoCidadao: Date.parse(`${c.nascimento}T12:00:00Z`), sexoCidadao: SEXO[c.sexo] ?? 4, racaCorCidadao: c.racaCor, nacionalidadeCidadao: c.nacionalidade,
        nomeMaeCidadao: c.nomeMae, ...(c.nomePai ? { nomePaiCidadao: c.nomePai } : {}),
        ...(usaCpf ? { cpfCidadao: c.cpf!, stNaoPossuiCpf: false } : { cnsCidadao: c.cns!, stNaoPossuiCpf: true, justificativaNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF }),
        ...(c.telefone ? { telefoneCelular: c.telefone } : {}), ...(c.email ? { emailCidadao: c.email } : {}), statusEhResponsavel: responsavel,
        ...(!responsavel && r?.cpf && cpfValido(r.cpf) ? { cpfResponsavelFamiliar: r.cpf } : !responsavel && r?.cns && cnsValido(r.cns) ? { cnsResponsavelFamiliar: r.cns } : {}),
      },
    };
    const erros = validarFichaCadastroIndividual(ficha, agora.getTime());
    if (erros.length) { pendencias.push(`${rot}: ${erros.join("; ")}`); continue; }
    arquivos[nomeArquivoEsus(ficha.uuid)] = dadoTransporteCadastroIndividual(ficha, p.instalacao, p.numLote ?? 0, agora.getTime());
  }
  const fichas = Object.keys(arquivos).length;
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}

// Tipo de imóvel (1 = domicílio), localização (PEC: 83 urbana, 84 rural, 205 periurbana) e situação de moradia (PEC: 75 próprio, 76 financiado, 77 alugado, 78 arrendado,
// 79 cedido, 80 ocupação, 81 situação de rua, 82 outra, 204 temporária) ainda não são coletados: só saem com valor padrão configurado (uso de teste); sem isso o domicílio vira pendência.
const TIPO_IMOVEL = Number(process.env.ESUS_TIPO_IMOVEL) || 0;
const LOCALIZACAO_PADRAO = Number(process.env.ESUS_LOCALIZACAO_PADRAO) || 0;
const SITUACAO_MORADIA_PADRAO = Number(process.env.ESUS_SITUACAO_MORADIA_PADRAO) || 0;

/** Lote .zip de fichas de Cadastro Domiciliar (um domicílio por ficha, com suas famílias ativas) da unidade. Dado ausente vira pendência. */
export async function gerarLoteCadastroDomiciliar(db: Db, ator: Ator, p: { profissionalLogin: string; ibge: string; instalacao: InstalacaoLedi; numLote?: number; agora?: Date }) {
  exigir(ator.perfil, "faturamento:gerar");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "esus_lote_cadastrodomiciliar", entidadeId: ator.estabelecimentoId, acao: "LEITURA" }); // exporta dados pessoais e clínicos
  const agora = p.agora ?? new Date();
  const ines = await inePorProfissional(db, ator.estabelecimentoId); // INE da equipe ativa de cada profissional (cabeçalho das fichas)
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const [u] = await db.select().from(usuario).where(eq(usuario.login, p.profissionalLogin.toLowerCase()));
  if (!u?.cns || !cnsValido(u.cns) || !u.cbo || !/^\d{6}$/.test(u.cbo)) throw new Error("Profissional sem CNS válido ou CBO");
  const linhas = await db
    .select({ dom: domicilio, fam: familia, c: cidadao, responsavel: familiaMembro.responsavel })
    .from(familiaMembro)
    .innerJoin(familia, eq(familia.id, familiaMembro.familiaId))
    .innerJoin(domicilio, eq(domicilio.id, familia.domicilioId))
    .innerJoin(cidadao, eq(cidadao.id, familiaMembro.cidadaoId))
    .where(and(eq(domicilio.estabelecimentoId, ator.estabelecimentoId), eq(familia.ativa, true), isNull(familia.excluidoEm), isNull(cidadao.excluidoEm)));
  const porDom = new Map<string, { dom: typeof domicilio.$inferSelect; fams: Map<string, { fam: typeof familia.$inferSelect; resp?: typeof cidadao.$inferSelect; n: number }> }>();
  for (const l of linhas) {
    const d = porDom.get(l.dom.id) ?? { dom: l.dom, fams: new Map() };
    const f = d.fams.get(l.fam.id) ?? { fam: l.fam, n: 0 };
    f.n++; if (l.responsavel) f.resp = l.c;
    d.fams.set(l.fam.id, f); porDom.set(l.dom.id, d);
  }
  const pendencias: string[] = [];
  const arquivos: Record<string, Uint8Array> = {};
  for (const { dom, fams } of porDom.values()) {
    const rot = `Domicílio ${dom.id.slice(0, 8)}`;
    const tipoImovel = dom.tipoImovel ?? TIPO_IMOVEL, localizacao = dom.localizacao ?? LOCALIZACAO_PADRAO, situacaoMoradia = dom.situacaoMoradia ?? SITUACAO_MORADIA_PADRAO;
    if (!tipoImovel || !localizacao || !situacaoMoradia) { pendencias.push(`${rot}: tipo de imóvel, localização e situação de moradia não coletados (defina ESUS_TIPO_IMOVEL, ESUS_LOCALIZACAO_PADRAO e ESUS_SITUACAO_MORADIA_PADRAO para teste)`); continue; }
    const ufDne = UF_DNE[p.ibge.slice(0, 2)];
    if (!ufDne) { pendencias.push(`${rot}: UF do município sem código DNE`); continue; }
    // Endereço do domicílio; se faltar, usa o do responsável familiar (cadastro do cidadão), que é onde a família reside.
    const resp0 = [...fams.values()].find((x) => x.resp)?.resp;
    const logradouro = dom.logradouro ?? resp0?.logradouro, bairro = dom.bairro ?? resp0?.bairro;
    const numero = dom.numero ?? resp0?.numero, cep = dom.cep ?? resp0?.cep, complemento = dom.complemento ?? resp0?.complemento;
    if (!logradouro || !bairro) { pendencias.push(`${rot}: sem logradouro ou bairro`); continue; }
    const tipoLog = separarTipoLogradouro(logradouro);
    if (!tipoLog) { pendencias.push(`${rot}: tipo de logradouro não reconhecido ("${logradouro.split(" ")[0]}")`); continue; }
    const familias = [...fams.values()].filter((x) => x.resp && ((x.resp.cns && cnsValido(x.resp.cns)) || (x.resp.cpf && cpfValido(x.resp.cpf)))).slice(0, 10).map((x) => ({
      dataNascimentoResponsavel: Date.parse(`${x.resp!.nascimento}T12:00:00Z`), numeroMembrosFamilia: x.n, ...(x.fam.numero ? { numeroProntuario: x.fam.numero } : {}),
      ...(x.resp!.cpf && cpfValido(x.resp!.cpf) ? { cpfResponsavel: x.resp!.cpf } : { numeroCnsResponsavel: x.resp!.cns! }),
    }));
    if (!familias.length) { pendencias.push(`${rot}: nenhuma família com responsável identificado por CNS/CPF`); continue; }
    const uuidFicha = `${randomUUID()}-${String(estab.cnes).slice(-4)}`;
    const ficha: FichaCadastroDomiciliar = {
      uuid: uuidFicha, uuidFichaOriginadora: uuidFicha, tpCdsOrigem: 3, fichaAtualizada: false, statusTermoRecusa: false, tipoDeImovel: tipoImovel, tipoEndereco: TIPO_ENDERECO_LOGRADOURO, condicaoMoradia: { localizacao, situacaoMoradiaPosseTerra: situacaoMoradia },
      headerTransport: { profissionalCNS: u.cns, cboCodigo_2002: u.cbo, cnes: estab.cnes, ...(ines.get(u.id) ? { ine: ines.get(u.id)! } : {}), dataAtendimento: agora.getTime(), codigoIbgeMunicipio: p.ibge },
      enderecoLocalPermanencia: { nomeLogradouro: tipoLog.nome, ...(numero ? { numero } : { stSemNumero: true }), ...(complemento ? { complemento } : {}), bairro, ...(cep ? { cep } : {}), codigoIbgeMunicipio: p.ibge, numeroDneUf: ufDne, tipoLogradouroNumeroDne: tipoLog.dne },
      familias,
    };
    const erros = validarFichaCadastroDomiciliar(ficha, agora.getTime());
    if (erros.length) { pendencias.push(`${rot}: ${erros.join("; ")}`); continue; }
    arquivos[nomeArquivoEsus(ficha.uuid)] = dadoTransporteCadastroDomiciliar(ficha, p.instalacao, p.numLote ?? 0, agora.getTime());
  }
  const fichas = Object.keys(arquivos).length;
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}

// Microárea e tipo de imóvel da visita ainda não são coletados: só saem com valor padrão configurado (uso de teste); sem isso a visita vira pendência.
const MICROAREA_PADRAO = process.env.ESUS_MICROAREA_PADRAO ?? "";

/** Lote .zip de fichas de Visita Domiciliar (uma por profissional/dia) das visitas da unidade no período. Dado ausente vira pendência. */
export async function gerarLoteVisitaDomiciliar(db: Db, ator: Ator, p: { de: string; ate: string; ibge: string; instalacao: InstalacaoLedi; numLote?: number; agora?: Date }) {
  exigir(ator.perfil, "faturamento:gerar");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "esus_lote_visitadomiciliar", entidadeId: ator.estabelecimentoId, acao: "LEITURA" }); // exporta dados pessoais e clínicos
  const agora = p.agora ?? new Date();
  const ines = await inePorProfissional(db, ator.estabelecimentoId); // INE da equipe ativa de cada profissional (cabeçalho das fichas)
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const linhas = await db.select({ v: visitaDomiciliar, c: cidadao, u: usuario }).from(visitaDomiciliar)
    .innerJoin(cidadao, eq(cidadao.id, visitaDomiciliar.cidadaoId)).innerJoin(usuario, eq(usuario.id, visitaDomiciliar.profissionalId))
    .where(and(eq(visitaDomiciliar.estabelecimentoId, ator.estabelecimentoId), isNull(visitaDomiciliar.excluidoEm), between(visitaDomiciliar.dataVisita, p.de, p.ate)));
  const pendencias: string[] = [];
  const grupos = new Map<string, { u: typeof usuario.$inferSelect; dia: string; itens: VisitaChild[] }>();
  // Microárea e tipo de imóvel reais do domicílio da família do cidadão (o valor padrão de teste só cobre quem não tem).
  const doms = linhas.length ? await db.select({ cid: familiaMembro.cidadaoId, microarea: domicilio.microarea, tipoImovel: domicilio.tipoImovel }).from(familiaMembro)
    .innerJoin(familia, eq(familia.id, familiaMembro.familiaId)).innerJoin(domicilio, eq(domicilio.id, familia.domicilioId))
    .where(and(inArray(familiaMembro.cidadaoId, [...new Set(linhas.map((l) => l.c.id))]), eq(familia.ativa, true), isNull(familia.excluidoEm))) : [];
  const domDe = new Map(doms.map((d) => [d.cid, d]));
  for (const { v, c, u } of linhas) {
    const rot = `Visita ${v.id.slice(0, 8)}`;
    if (!u.cns || !cnsValido(u.cns) || !u.cbo || !/^\d{6}$/.test(u.cbo)) { pendencias.push(`${rot}: profissional ${u.login} sem CNS válido ou CBO`); continue; }
    // O PEC de treinamento recusou CBOs de técnico de enfermagem (3222xx) e médicos específicos na ficha de visita; aceitou agentes comunitários/de endemias (5151xx).
    if (!u.cbo.startsWith("5151")) { pendencias.push(`${rot}: CBO ${u.cbo} não aceito na visita domiciliar (aceitos nos testes: 5151xx)`); continue; }
    if (!v.turno) { pendencias.push(`${rot}: sem turno`); continue; }
    const microArea = domDe.get(c.id)?.microarea || MICROAREA_PADRAO, tipoImovelVisita = domDe.get(c.id)?.tipoImovel || TIPO_IMOVEL;
    if (!microArea || !tipoImovelVisita) { pendencias.push(`${rot}: microárea e tipo de imóvel não coletados (defina ESUS_MICROAREA_PADRAO e ESUS_TIPO_IMOVEL para teste)`); continue; }
    const motivos = [...new Set(v.motivos.map((m) => MOTIVO_VISITA_LEDI[m]).filter((x): x is number => !!x))];
    if (v.desfecho === 1 && !motivos.length) { pendencias.push(`${rot}: motivos sem código LEDI`); continue; }
    const usaCpf = !!c.cpf && cpfValido(c.cpf);
    if (!usaCpf && !(c.cns && cnsValido(c.cns))) { pendencias.push(`${rot}: paciente sem CNS/CPF válido`); continue; }
    if (!usaCpf && !JUSTIFICATIVA_SEM_CPF) { pendencias.push(`${rot}: paciente sem CPF; defina ESUS_JUSTIFICATIVA_SEM_CPF`); continue; }
    const g = grupos.get(`${u.id}|${v.dataVisita}`) ?? { u, dia: v.dataVisita, itens: [] };
    g.itens.push({ turno: v.turno, numProntuario: c.id.slice(0, 8), dtNascimento: Date.parse(`${c.nascimento}T12:00:00Z`), sexo: SEXO[c.sexo] ?? 4, motivosVisita: v.desfecho === 1 ? motivos : [], desfecho: v.desfecho, microArea, stForaArea: false, tipoDeImovel: tipoImovelVisita,
      ...(usaCpf ? { cpfCidadao: c.cpf!, stCidadaoNaoPossuiCpf: false } : { cnsCidadao: c.cns!, stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF }) });
    grupos.set(`${u.id}|${v.dataVisita}`, g);
  }
  const uuidEstavel = (cnes: string, conteudo: unknown) => { const h = createHash("sha1").update(JSON.stringify(conteudo)).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}-${String(cnes).slice(-4)}`; };
  const arquivos: Record<string, Uint8Array> = {};
  for (const g of grupos.values()) {
    for (let i = 0; i < g.itens.length; i += 99) {
      const ficha: FichaVisitaDomiciliar = {
        uuidFicha: uuidEstavel(estab.cnes, [g.dia, g.u.id, g.itens]), tpCdsOrigem: 3,
        headerTransport: { profissionalCNS: g.u.cns!, cboCodigo_2002: g.u.cbo!, cnes: estab.cnes, ...(ines.get(g.u.id) ? { ine: ines.get(g.u.id)! } : {}), dataAtendimento: horaAtendimento(g.dia, agora), codigoIbgeMunicipio: p.ibge },
        visitasDomiciliares: g.itens.slice(i, i + 99),
      };
      const erros = validarFichaVisitaDomiciliar(ficha, agora.getTime());
      if (erros.length) { pendencias.push(`Ficha de ${g.u.login}: ${erros.join("; ")}`); continue; }
      arquivos[nomeArquivoEsus(ficha.uuidFicha)] = dadoTransporteVisitaDomiciliar(ficha, p.instalacao, p.numLote ?? 0, agora.getTime());
    }
  }
  const fichas = Object.keys(arquivos).length;
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}

/**
 * Lote de fichas de Atividade Coletiva (tipo 6, avaliação/procedimento coletivo) do período: uma ficha por atividade da unidade.
 * Não inventa dado: sem público-alvo, sem CNS/CBO do responsável ou PSE sem setor a atividade vira pendência. Participante sem CNS/CPF válido sai da lista
 * nominal (continua no total) e é avisado. Temas e práticas em saúde não são enviados (opcionais; o domínio do SIGSS não bate com o oficial).
 */
export async function gerarLoteAtividadeColetiva(db: Db, ator: Ator, p: { de: string; ate: string; ibge: string; instalacao: InstalacaoLedi; numLote?: number; agora?: Date }) {
  exigir(ator.perfil, "faturamento:gerar");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "esus_lote_atividadecoletiva", entidadeId: ator.estabelecimentoId, acao: "LEITURA" }); // exporta dados pessoais
  const agora = p.agora ?? new Date();
  const ines = await inePorProfissional(db, ator.estabelecimentoId); // INE da equipe ativa de cada profissional (cabeçalho das fichas)
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const atividades = await db.select().from(atividadeColetiva)
    .where(and(eq(atividadeColetiva.estabelecimentoId, ator.estabelecimentoId), isNull(atividadeColetiva.excluidoEm), between(atividadeColetiva.data, p.de, p.ate)));
  const pendencias: string[] = [];
  const arquivos: Record<string, Uint8Array> = {};
  if (atividades.length === 0) return { arquivo: null, fichas: 0, pendencias };
  const ids = atividades.map((a) => a.id);
  const parts = await db.select({ x: atividadeColetivaParticipante, c: cidadao }).from(atividadeColetivaParticipante).innerJoin(cidadao, eq(cidadao.id, atividadeColetivaParticipante.cidadaoId))
    .where(and(inArray(atividadeColetivaParticipante.atividadeId, ids), isNull(atividadeColetivaParticipante.excluidoEm)));
  const porAtividade = new Map<string, typeof parts>();
  for (const r of parts) porAtividade.set(r.x.atividadeId, [...(porAtividade.get(r.x.atividadeId) ?? []), r]);
  const equipeIds = [...new Set(atividades.flatMap((a) => [a.profissionalId, ...a.profissionaisApoio]))];
  const equipe = new Map((await db.select().from(usuario).where(inArray(usuario.id, equipeIds))).map((u) => [u.id, u]));
  const uuidEstavel = (cnes: string, conteudo: unknown) => { const h = createHash("sha1").update(JSON.stringify(conteudo)).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}-${String(cnes).slice(-4)}`; };
  for (const a of atividades) {
    const rot = `Atividade ${a.data} ${a.procedimento} (${a.id.slice(0, 8)})`;
    const resp = equipe.get(a.profissionalId);
    const cboResp = a.cbo ?? resp?.cbo ?? "";
    if (!resp?.cns || !cnsValido(resp.cns) || !/^\d{6}$/.test(cboResp)) { pendencias.push(`${rot}: responsável sem CNS válido ou CBO`); continue; }
    const profissionais = [{ cnsProfissional: resp.cns, codigoCbo2002: cboResp }];
    let equipeOk = true;
    for (const id of a.profissionaisApoio) {
      const u = equipe.get(id);
      if (!u?.cns || !cnsValido(u.cns) || !u.cbo || !/^\d{6}$/.test(u.cbo)) { pendencias.push(`${rot}: profissional de apoio ${u?.login ?? id.slice(0, 8)} sem CNS válido ou CBO`); equipeOk = false; break; }
      if (u.cns !== resp.cns) profissionais.push({ cnsProfissional: u.cns, codigoCbo2002: u.cbo });
    }
    if (!equipeOk) continue;
    const pse = a.pse;
    const der = derivarDeMarcadores(pse?.marcadores ?? []); // atividades antigas: o SIGSS guardava temas, práticas, público e setor do PSE como marcadores
    const publicoAlvo = a.publicoAlvo.length ? a.publicoAlvo : der.publicoAlvo;
    const setor = pse?.setor ?? der.setor;
    if (publicoAlvo.length === 0) { pendencias.push(`${rot}: sem público-alvo (obrigatório na ficha; edite a atividade e marque)`); continue; }
    if (pse?.inep && !setor) { pendencias.push(`${rot}: PSE sem o setor (educação ou saúde)`); continue; }
    const lista: ParticipanteAtividade[] = [];
    for (const { x, c } of porAtividade.get(a.id) ?? []) {
      const usaCpf = !!c.cpf && cpfValido(c.cpf);
      if (!usaCpf && !(c.cns && cnsValido(c.cns) && JUSTIFICATIVA_SEM_CPF)) { pendencias.push(`Aviso — ${rot}: participante ${c.id.slice(0, 8)} sem CPF válido (ou CNS com ESUS_JUSTIFICATIVA_SEM_CPF) ficou fora da lista nominal, mas conta no total`); continue; }
      lista.push({ dataNascimento: Date.parse(`${c.nascimento}T12:00:00Z`), sexo: SEXO[c.sexo] ?? 4, avaliacaoAlterada: x.avaliacaoAlterada, cessouHabitoFumar: x.cessouFumo, abandonouGrupo: x.abandonouGrupo,
        ...(x.pesoKg ? { peso: Number(x.pesoKg) } : {}), ...(x.alturaCm ? { altura: Number(x.alturaCm) } : {}),
        ...(usaCpf ? { cpfParticipante: c.cpf!, stCidadaoNaoPossuiCpf: false } : { cnsParticipante: c.cns!, stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF }) });
    }
    const numParticipantes = Math.max(a.quantidade, lista.length, 1);
    const alteradasNominais = (porAtividade.get(a.id) ?? []).filter((r) => r.x.avaliacaoAlterada).length;
    const ficha: FichaAtividadeColetiva = {
      uuidFicha: uuidEstavel(estab.cnes, [a.id, a.data, a.procedimento]), tbCdsOrigem: 3,
      headerTransport: { profissionalCNS: resp.cns, cboCodigo_2002: cboResp, cnes: estab.cnes, ...(ines.get(resp.id) ? { ine: ines.get(resp.id)! } : {}), dataAtendimento: horaAtendimento(a.data, agora), codigoIbgeMunicipio: p.ibge },
      atividadeTipo: ATIVIDADE_TIPO_AVALIACAO_PROCEDIMENTO_COLETIVO, ...(der.praticas.includes(PRATICA_OUTRO_PROCEDIMENTO_COLETIVO) ? { procedimento: a.procedimento } : {}),
      cnesLocalAtividade: estab.cnes, profissionais, publicoAlvo, praticasEmSaude: der.praticas, ...(der.temas.length ? { temasParaSaude: der.temas } : {}),
      participantes: lista, numParticipantes, numAvaliacoesAlteradas: Math.min(Math.max(pse?.avaliacoesAlteradas ?? 0, alteradasNominais), numParticipantes),
      ...(pse?.turno ? { turno: pse.turno } : {}), ...(pse?.inep ? { inep: Number(pse.inep) } : {}), pseEducacao: setor === "EDUCACAO", pseSaude: setor === "SAUDE",
    };
    const erros = validarFichaAtividadeColetiva(ficha, agora.getTime());
    if (erros.length) { pendencias.push(`${rot}: ${erros.join("; ")}`); continue; }
    arquivos[nomeArquivoEsus(ficha.uuidFicha)] = dadoTransporteAtividadeColetiva(ficha, p.instalacao, p.numLote ?? 0, agora.getTime());
  }
  const fichas = Object.keys(arquivos).length;
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}

/** Lote de fichas de Marcadores de Consumo Alimentar do período: uma ficha por registro. Falta de CNS/CPF, de CNS/CBO do profissional ou de resposta vira pendência. */
export async function gerarLoteConsumoAlimentar(db: Db, ator: Ator, p: { de: string; ate: string; ibge: string; instalacao: InstalacaoLedi; numLote?: number; agora?: Date }) {
  exigir(ator.perfil, "faturamento:gerar");
  await db.insert(auditLog).values({ usuarioId: ator.usuarioId, entidade: "esus_lote_consumoalimentar", entidadeId: ator.estabelecimentoId, acao: "LEITURA" }); // exporta dados pessoais
  const agora = p.agora ?? new Date();
  const ines = await inePorProfissional(db, ator.estabelecimentoId); // INE da equipe ativa de cada profissional (cabeçalho das fichas)
  const [estab] = await db.select().from(estabelecimento).where(eq(estabelecimento.id, ator.estabelecimentoId));
  const linhas = await db.select({ f: consumoAlimentar, c: cidadao, u: usuario }).from(consumoAlimentar)
    .innerJoin(cidadao, eq(cidadao.id, consumoAlimentar.cidadaoId)).innerJoin(usuario, eq(usuario.id, consumoAlimentar.profissionalId))
    .where(and(eq(consumoAlimentar.estabelecimentoId, ator.estabelecimentoId), isNull(consumoAlimentar.excluidoEm), between(consumoAlimentar.data, p.de, p.ate)));
  const pendencias: string[] = [];
  const arquivos: Record<string, Uint8Array> = {};
  const uuidEstavel = (cnes: string, conteudo: unknown) => { const h = createHash("sha1").update(JSON.stringify(conteudo)).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}-${String(cnes).slice(-4)}`; };
  for (const { f, c, u } of linhas) {
    const rot = `Consumo alimentar ${f.data} (${f.id.slice(0, 8)})`;
    if (!u.cns || !cnsValido(u.cns) || !u.cbo || !/^\d{6}$/.test(u.cbo)) { pendencias.push(`${rot}: profissional ${u.login} sem CNS válido ou CBO`); continue; }
    const usaCpf = !!c.cpf && cpfValido(c.cpf);
    if (!usaCpf && !(c.cns && cnsValido(c.cns))) { pendencias.push(`${rot}: paciente sem CNS/CPF válido`); continue; }
    if (!usaCpf && !JUSTIFICATIVA_SEM_CPF) { pendencias.push(`${rot}: paciente sem CPF; defina ESUS_JUSTIFICATIVA_SEM_CPF (código LEDI)`); continue; }
    const ficha: FichaConsumoAlimentar = {
      uuidFicha: uuidEstavel(estab.cnes, [f.id, f.data]), tpCdsOrigem: 3,
      headerTransport: { profissionalCNS: u.cns, cboCodigo_2002: u.cbo, cnes: estab.cnes, ...(ines.get(u.id) ? { ine: ines.get(u.id)! } : {}), dataAtendimento: horaAtendimento(f.data, agora), codigoIbgeMunicipio: p.ibge },
      ...(usaCpf ? { cpfCidadao: c.cpf!, stCidadaoNaoPossuiCpf: false } : { cnsCidadao: c.cns!, stCidadaoNaoPossuiCpf: true, justificativaCidadaoNaoPossuiCpf: JUSTIFICATIVA_SEM_CPF }),
      dataNascimento: Date.parse(`${c.nascimento}T12:00:00Z`), sexo: SEXO[c.sexo] ?? 4, localAtendimento: f.localAtendimento, faixa: f.faixa as FichaConsumoAlimentar["faixa"], respostas: f.respostas,
    };
    const erros = validarFichaConsumoAlimentar(ficha, agora.getTime());
    if (erros.length) { pendencias.push(`${rot}: ${erros.join("; ")}`); continue; }
    arquivos[nomeArquivoEsus(ficha.uuidFicha)] = dadoTransporteConsumoAlimentar(ficha, p.instalacao, p.numLote ?? 0, agora.getTime());
  }
  const fichas = Object.keys(arquivos).length;
  return { arquivo: fichas ? zipSync(arquivos) : null, fichas, pendencias };
}
