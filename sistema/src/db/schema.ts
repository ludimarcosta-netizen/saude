import { isNull, sql } from "drizzle-orm";
import { pgTable, uuid, text, timestamp, date, boolean, jsonb, integer, bigint, numeric, primaryKey, index, uniqueIndex, check } from "drizzle-orm/pg-core";

const auditoria = {
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow().notNull(),
  excluidoEm: timestamp("excluido_em", { withTimezone: true }), // exclusão lógica (TR)
};

export const municipioConfig = pgTable(
  "municipio_config",
  {
    id: integer("id").primaryKey().default(1),
    nome: text("nome").notNull(),
    uf: text("uf").notNull().default("GO"),
    ibge: text("ibge"),
    cnpj: text("cnpj"),
    orgaoSaude: text("orgao_saude").notNull().default("Secretaria Municipal de Saúde"),
    siglaOrgao: text("sigla_orgao").notNull().default("SMS"),
    fusoHorario: text("fuso_horario").notNull().default("America/Sao_Paulo"),
    telefone: text("telefone"),
    endereco: text("endereco"),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check("municipio_config_singleton", sql`${t.id} = 1`)],
);

export const estabelecimento = pgTable(
  "estabelecimento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cnes: text("cnes").notNull(),
    nome: text("nome").notNull(),
    tipo: text("tipo").notNull(), // UBS, HOSPITAL, VIGILANCIA...
    valorEstoque: boolean("valor_estoque").notNull().default(false), // controla custo e valor do estoque (R$) nesta unidade; desligado por padrão
    ...auditoria,
  },
  (t) => [uniqueIndex("estabelecimento_cnes_ativo_uniq").on(t.cnes).where(isNull(t.excluidoEm))],
);

export const usuario = pgTable(
  "usuario",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    login: text("login").notNull(),
    senhaHash: text("senha_hash").notNull(),
    nome: text("nome").notNull(),
    cns: text("cns"),
    cbo: text("cbo"), // ocupação (CBO) do profissional, exigida no BPA/e-SUS
    ativo: boolean("ativo").notNull().default(true),
    tokenVersao: integer("token_versao").notNull().default(1),
    ...auditoria,
  },
  (t) => [uniqueIndex("usuario_login_ativo_uniq").on(t.login).where(isNull(t.excluidoEm))],
);

/** Perfil por estabelecimento: o usuário escolhe ambos no login (TR). */
export const acesso = pgTable(
  "acesso",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    perfil: text("perfil").notNull(), // ADMIN, MEDICO, ENFERMEIRO, RECEPCAO, FATURAMENTO...
    ...auditoria,
  },
  (t) => [uniqueIndex("acesso_unico").on(t.usuarioId, t.estabelecimentoId, t.perfil)],
);

export const cidadao = pgTable(
  "cidadao",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    nomeSocial: text("nome_social"),
    chaveFonetica: text("chave_fonetica").notNull(),
    nascimento: date("nascimento").notNull(),
    sexo: text("sexo").notNull(),
    cns: text("cns"),
    cpf: text("cpf"),
    nomeMae: text("nome_mae"),
    // Contato e endereço (necessários para o cadastro individual do e-SUS e para a RNDS); tudo opcional.
    telefone: text("telefone"), // só dígitos, com DDD
    email: text("email"),
    cep: text("cep"),
    logradouro: text("logradouro"),
    numero: text("numero"),
    complemento: text("complemento"),
    bairro: text("bairro"),
    municipioIbge: text("municipio_ibge"), // 7 dígitos
    uf: text("uf"),
    // Identificação complementar (cadastro individual do e-SUS): domínios LEDI.
    racaCor: integer("raca_cor"), // 1 branca, 2 preta, 3 parda, 4 amarela, 5 indígena
    rg: text("rg"), rgOrgaoEmissor: text("rg_orgao_emissor"), rgUf: text("rg_uf"), rgEmissaoEm: date("rg_emissao_em"), // SIGSS entf_rg*; órgão pelo catálogo dominio_pessoal (ORGAO_EMISSOR)
    pis: text("pis"), dnv: text("dnv"), // PIS/PASEP (11 dígitos, dígito verificador) e declaração de nascido vivo (11 dígitos)
    estadoCivil: text("estado_civil"), situacaoFamiliar: text("situacao_familiar"), grauInstrucao: text("grau_instrucao"), religiao: text("religiao"), ocupacaoCbo: text("ocupacao_cbo"), // códigos do SIGSS (dominio_pessoal) e CBO 2002 de 6 dígitos
    fotoCaminho: text("foto_caminho"), fotoSha256: text("foto_sha256"), fotoExt: text("foto_ext"), fotoEm: timestamp("foto_em", { withTimezone: true }), // foto do cadastro (JPG ou PNG, até 2 MB), guardada na pasta de anexos
    bloqueioTipo: text("bloqueio_tipo"), // SIGSS isen_is_bloqueado + tb_tipo_bloqueio: OBITO, CADASTRO_INCOMPLETO, OUTRO_MUNICIPIO, FALTA_DOCUMENTACAO, OUTROS_MOTIVOS, ABSENTEISMO; alerta, não impede agendar
    bloqueioObs: text("bloqueio_obs"),
    alergiaMedicamentos: text("alergia_medicamentos"), alergiaAlimentos: text("alergia_alimentos"), alergiaOutros: text("alergia_outros"), // SIGSS isen_alerg_*
    etnia: text("etnia"), // código da etnia indígena (tabela `etnia`, 4 caracteres); só com raça/cor indígena
    nacionalidade: integer("nacionalidade"), // 1 brasileira, 2 naturalizada, 3 estrangeira
    nomePai: text("nome_pai"),
    municipioNascimentoIbge: text("municipio_nascimento_ibge"), // 7 dígitos
    situacaoRua: boolean("situacao_rua"), // null = não informado
    ativo: boolean("ativo").notNull().default(true),
    ...auditoria,
  },
  (t) => [index("cidadao_fonetica").on(t.chaveFonetica), index("cidadao_cns").on(t.cns), index("cidadao_cpf").on(t.cpf)],
);

export const vacinacao = pgTable("vacinacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  imunobiologico: text("imunobiologico").notNull(),
  dose: text("dose").notNull(),
  lote: text("lote").notNull(),
  aplicadaEm: date("aplicada_em").notNull(),
  // campos exigidos pelo documento RIA da RNDS (opcionais: só obrigatórios para envio real)
  fabricante: text("fabricante"),
  validadeLote: date("validade_lote"),
  estrategia: text("estrategia"),
  grupoAtendimento: text("grupo_atendimento"),
  localAplicacao: text("local_aplicacao"),
  viaAdministracao: text("via_administracao"),
  condicaoMaternal: text("condicao_maternal"),
  turno: integer("turno"), // SIGSS plin_turno: 1 manhã, 2 tarde, 3 noite
  doseRepetida: boolean("dose_repetida").notNull().default(false), // SIGSS plin_dose_repetida: dose aplicada de novo (3% das doses)
  cid10Indicacao: text("cid10_indicacao"), // SIGSS tcid_id: CID que indica a vacina (imunobiológicos especiais)
  proximaDose: date("proxima_dose"), // aprazamento (SIPNI: plin_dt_aprazamento): data prevista da próxima dose
  ...auditoria,
});

/** Trilha de envios/recebimentos com o MS: evidência de integração. */
export const envioIntegracao = pgTable("envio_integracao", {
  id: uuid("id").primaryKey().defaultRandom(),
  sistema: text("sistema").notNull(), // RNDS, ESUS, BPA...
  modo: text("modo").notNull(),
  referencia: text("referencia").notNull(),
  status: text("status").notNull(), // PENDENTE, ENVIADO, ERRO
  protocolo: text("protocolo"),
  payload: jsonb("payload"),
  erro: text("erro"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  usuarioId: uuid("usuario_id"),
  estabelecimentoId: uuid("estabelecimento_id"),
  perfil: text("perfil"),
  ip: text("ip"),
  entidade: text("entidade").notNull(),
  entidadeId: text("entidade_id").notNull(),
  acao: text("acao").notNull(), // INCLUSAO, ALTERACAO, EXCLUSAO, LEITURA
  antes: jsonb("antes"),
  depois: jsonb("depois"),
  em: timestamp("em", { withTimezone: true }).defaultNow().notNull(),
});

/** Horário ofertado por um profissional em um estabelecimento. */
export const agendaHorario = pgTable(
  "agenda_horario",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    inicio: timestamp("inicio", { withTimezone: true }).notNull(),
    duracaoMin: integer("duracao_min").notNull(),
    atividade: text("atividade").notNull().default("CONSULTA"),
    especializada: boolean("especializada").notNull().default(false), // SIGSS agco_is_especializada: agenda de atendimento especializado (define o procedimento padrão da consulta)
    odonto: boolean("odonto").notNull().default(false), // agenda de atendimento odontológico separada (SIGSS agco_is_odonto)
    bloqueado: boolean("bloqueado").notNull().default(false), // SIGSS capr_vagas = 0 com capr_motivo_bloqueio: horário fora de atendimento (feriado, férias, recesso, reunião)
    motivoBloqueio: text("motivo_bloqueio"),
    ...auditoria,
  },
  (t) => [
    uniqueIndex("horario_unico").on(t.profissionalId, t.inicio),
    index("horario_estab_inicio").on(t.estabelecimentoId, t.inicio),
  ],
);

export const agendamento = pgTable(
  "agendamento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    horarioId: uuid("horario_id").notNull().references(() => agendaHorario.id),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    status: text("status").notNull().default("AGENDADO"), // AGENDADO, CHEGOU, CONSULTADO, FALTOU, CANCELADO (desmarcado = CANCELADO)
    chegouEm: timestamp("chegou_em", { withTimezone: true }),
    risco: text("risco"), // classificação na chegada: EMERGENCIA, MUITO_URGENTE, URGENTE, POUCO_URGENTE, NORMAL
    urgencia: boolean("urgencia").notNull().default(false), // SIGSS agco_is_urgencia: marcada ao agendar
    demandaImediata: boolean("demanda_imediata").notNull().default(false), // SIGSS agco_is_demanda_imediata
    encaixe: boolean("encaixe").notNull().default(false), // SIGSS agco_is_excedeu_vaga: além da vaga do horário
    observacao: text("observacao"),
    motivoCancelamento: text("motivo_cancelamento"),
    numero: bigint("numero", { mode: "number" }).generatedAlwaysAsIdentity(), // SIGSS agco_numero: "número da consulta", sequencial único
    origemEstabelecimentoId: uuid("origem_estabelecimento_id").references(() => estabelecimento.id), // SIGSS unsa_origem: unidade que marcou (outra unidade = agendamento entre unidades); nulo nos anteriores
    ficha: integer("ficha"), // SIGSS agco_num_ficha: ordem do agendamento na agenda do profissional no dia (1, 2, 3...); nulo nos agendamentos anteriores
    emObservacao: boolean("em_observacao").notNull().default(false), // SIGSS agco_is_observacao: paciente em observação no P.A./sala de medicação
    altaObservacaoEm: timestamp("alta_observacao_em", { withTimezone: true }), // SIGSS agco_is_alta_observacao
    ...auditoria,
  },
  // um horário só pode ter UM agendamento regular ativo (garantido no banco); o encaixe é a exceção explícita
  (t) => [
    uniqueIndex("agendamento_horario_ativo").on(t.horarioId).where(sql`${t.status} in ('AGENDADO','CHEGOU','CONSULTADO','FALTOU') and not ${t.encaixe}`),
    index("agendamento_cidadao").on(t.cidadaoId),
    uniqueIndex("agendamento_numero").on(t.numero),
  ],
);

/**
 * Cota de agenda (SIGSS tb_cotas_convenios): quantidade de consultas que a unidade de origem (ou qualquer uma, se nula) pode marcar na agenda da unidade de destino, opcionalmente de um
 * profissional, no período. O consumo é contado dos agendamentos (não cancelados) do período. `bloqueia`: com a cota esgotada o agendamento é recusado; sem ele, apenas avisa.
 */
export const cotaAgenda = pgTable("cota_agenda", {
  id: uuid("id").primaryKey().defaultRandom(),
  destinoId: uuid("destino_id").notNull().references(() => estabelecimento.id),
  origemId: uuid("origem_id").references(() => estabelecimento.id),
  profissionalId: uuid("profissional_id").references(() => usuario.id),
  inicio: date("inicio").notNull(),
  fim: date("fim").notNull(),
  quantidade: integer("quantidade").notNull(),
  bloqueia: boolean("bloqueia").notNull().default(false),
  ativa: boolean("ativa").notNull().default(true),
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [index("cota_agenda_destino").on(t.destinoId, t.inicio, t.fim)]);

/** Atendimento clínico (SOAP). Após finalizado fica imutável; correções viram novo registro. */
export const atendimento = pgTable(
  "atendimento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    agendamentoId: uuid("agendamento_id").references(() => agendamento.id),
    subjetivo: text("subjetivo").notNull().default(""),
    objetivo: text("objetivo").notNull().default(""),
    avaliacao: text("avaliacao").notNull().default(""),
    plano: text("plano").notNull().default(""),
    cid10: text("cid10"),
    ciaps: text("ciaps").array(), // CIAP-2 avaliados no atendimento (SIGSS hpdn_ciap: 30% das hipóteses); no e-SUS vão como problema/condição
    procedimento: text("procedimento"), // código SIGTAP (10 dígitos) para faturamento
    condutaEsus: integer("conduta_esus"), // conduta do atendimento individual no e-SUS (1 a 5); sem ela o atendimento não entra no lote
    procedimentosAdicionais: text("procedimentos_adicionais").array(), // outros procedimentos SIGTAP do mesmo atendimento (cada um vira produção)
    // Atendimento odontológico (LEDI): códigos do domínio e-SUS, exigidos pelo PEC na ficha odontológica.
    gestante: boolean("gestante").notNull().default(false), // atendimento odontológico (e-SUS)
    necessidadesEspeciais: boolean("necessidades_especiais").notNull().default(false),
    encaminhamentosOdonto: integer("encaminhamentos_odonto").array(),
    vigilanciaBucal: integer("vigilancia_bucal").array(),
    status: text("status").notNull().default("RASCUNHO"), // RASCUNHO, FINALIZADO
    finalizadoEm: timestamp("finalizado_em", { withTimezone: true }),
    ...auditoria,
  },
  (t) => [index("atendimento_cidadao").on(t.cidadaoId, t.criadoEm)],
);

export const produto = pgTable(
  "produto",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    unidade: text("unidade").notNull(), // CP, AMP, FR, ...
    controlado: boolean("controlado").notNull().default(false), // psicotrópicos (portaria 344)
    catmat: text("catmat"), // código BR do catálogo nacional (BNAFAR)
    tipoProduto: text("tipo_produto").notNull().default("B"), // B básico, S estratégico/especializado (BNAFAR)
    classeCodigo: text("classe_codigo"), // grupo do produto (tabela produto_classe): medicamento, material médico, odontológico, limpeza...
    concentracao: text("concentracao"), // ex.: 500 mg, 0,25 mg/mL
    ativo: boolean("ativo").notNull().default(true),
    ...auditoria,
  },
  (t) => [uniqueIndex("produto_nome_unico").on(t.nome)],
);

export const loteEstoque = pgTable(
  "lote_estoque",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    produtoId: uuid("produto_id").notNull().references(() => produto.id),
    lote: text("lote").notNull(),
    validade: date("validade").notNull(),
    quantidade: integer("quantidade").notNull(),
    cnpjFabricante: text("cnpj_fabricante"), // 14 dígitos (BNAFAR)
    valorUnitario: numeric("valor_unitario", { precision: 14, scale: 4 }), // custo por unidade do lote (SIGSS: eeit_valor_unit_lote); nulo = desconhecido, não zero
    ...auditoria,
  },
  (t) => [uniqueIndex("lote_unico").on(t.estabelecimentoId, t.produtoId, t.lote, t.validade), index("lote_produto").on(t.estabelecimentoId, t.produtoId, t.validade)],
);

export const movimentacaoEstoque = pgTable(
  "movimentacao_estoque",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    loteId: uuid("lote_id").notNull().references(() => loteEstoque.id),
    tipo: text("tipo").notNull(), // ENTRADA, DISPENSACAO, AJUSTE_POSITIVO, AJUSTE_NEGATIVO
    quantidade: integer("quantidade").notNull(), // sempre positiva; o sinal vem do tipo
    cidadaoId: uuid("cidadao_id").references(() => cidadao.id),
    usuarioId: uuid("usuario_id").notNull().references(() => usuario.id),
    motivo: text("motivo"),
    valorUnitario: numeric("valor_unitario", { precision: 14, scale: 4 }), // custo unitário na data do movimento (nulo = sem custo ou controle de valores desligado)
    // dados da entrada (SIGSS tb_estoque_entrada): tipo e documento fiscal. Nulos nas demais movimentações.
    tipoEntrada: text("tipo_entrada"), // COMPRA, DOACAO, RETORNO, PERMUTA, EMPRESTIMO, DEVOLUCAO_EMPRESTIMO, INICIO_ESTOQUE
    notaFiscalNumero: text("nota_fiscal_numero"),
    notaFiscalSerie: text("nota_fiscal_serie"),
    notaFiscalData: date("nota_fiscal_data"),
    notaFiscalValor: numeric("nota_fiscal_valor", { precision: 14, scale: 2 }),
    fornecedor: text("fornecedor"),
    empenho: text("empenho"),
    processoLicitatorio: text("processo_licitatorio"),
    fonteRecurso: text("fonte_recurso"),
    prescritorId: uuid("prescritor_id").references(() => usuario.id), // quem prescreveu (SIGSS: prsa na saída da farmácia); obrigatório para controlados
    receitaId: uuid("receita_id").references(() => receita.id), // dispensação vinculada à receita médica (SIGSS tb_estoque_saida + tb_receituario_atendimentos)
    duracaoDias: integer("duracao_dias"), // duração em dias para calcular próxima retirada (SIGSS tb_esit_frequencia)
    proximaRetiradaEm: date("proxima_retirada_em"),
    em: timestamp("em", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("mov_estoque_receita_idx").on(t.receitaId)],
);

/** Tabela Unificada SIGTAP (DATASUS): carregada por competência (AAAAMM). */
export const sigtapProcedimento = pgTable("sigtap_procedimento", {
  codigo: text("codigo").primaryKey(),
  nome: text("nome").notNull(),
  sexo: text("sexo").notNull(), // M, F, I (ambos)
  valorSa: bigint("valor_sa", { mode: "number" }).notNull(), // centavos
  valorSh: bigint("valor_sh", { mode: "number" }).notNull(),
  valorSp: bigint("valor_sp", { mode: "number" }).notNull(),
  competencia: text("competencia").notNull(),
  // Regras que decidem para qual instrumento do Ministério o procedimento vai e se a linha é válida (SIGTAP, ver docs/fluxos-producao.md)
  financiamento: text("financiamento").notNull().default(""), // 01 PAB (vai pelo e-SUS APS, nunca no SIA), 06 MAC, 07 VISA, 04 FAEC...
  idadeMinMeses: integer("idade_min_meses").notNull().default(0),
  idadeMaxMeses: integer("idade_max_meses").notNull().default(9999),
  qtMaxima: integer("qt_maxima").notNull().default(9999),
  registros: text("registros").array().notNull().default(sql`'{}'::text[]`), // 01 BPA-C, 02 BPA-I, 03-05 AIH, 06-07 APAC, 08-09 RAAS, 10 e-SUS APS
  exigencias: text("exigencias").array().notNull().default(sql`'{}'::text[]`), // detalhes: 009 exige CPF/CNS, 012 idade no BPA-C, 021 sem CBO, 034 sem CPF/CNS, 036 autorização, 038 serviço/classificação, 048 CID
});
export const sigtapOcupacao = pgTable("sigtap_ocupacao", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull() });
export const sigtapProcedimentoOcupacao = pgTable(
  "sigtap_procedimento_ocupacao",
  { procedimento: text("procedimento").notNull(), ocupacao: text("ocupacao").notNull() },
  (t) => [primaryKey({ columns: [t.procedimento, t.ocupacao] })],
);

export const leito = pgTable(
  "leito",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    codigo: text("codigo").notNull(), // identificação física (ex.: "CLM-03")
    setor: text("setor").notNull(), // ex.: Clínica Médica, UTI, Pediatria
    tipo: text("tipo").notNull().default("ENFERMARIA"), // ENFERMARIA, UTI
    ativo: boolean("ativo").notNull().default(true),
    ...auditoria,
  },
  (t) => [uniqueIndex("leito_codigo_unico").on(t.estabelecimentoId, t.codigo)],
);

export const internacao = pgTable(
  "internacao",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    leitoId: uuid("leito_id").notNull().references(() => leito.id),
    medicoId: uuid("medico_id").notNull().references(() => usuario.id),
    carater: text("carater").notNull(), // ELETIVO, URGENCIA
    procedimentoSolicitado: text("procedimento_solicitado"), // SIGTAP (10 dígitos)
    cidPrincipal: text("cid_principal").notNull(),
    cidSecundario: text("cid_secundario"),
    cidCausasAssociadas: text("cid_causas_associadas"),
    tipoAcidente: text("tipo_acidente"), // causa externa: TRANSITO, TRABALHO_TIPICO, TRABALHO_TRAJETO
    clinica: text("clinica"), // código da clínica (SIGSS/AIH): 01 cirúrgica, 02 obstétrica, 03 clínica médica, 04 crônicos, 05 psiquiatria, 07 pediátrica...
    observacao: text("observacao"),
    // campos do laudo de AIH (SIGSS hoin_sint_clinicos, hoin_just_internacao, hoin_res_diagnostico, hoin_diag_inicial) e responsável pelo paciente (isen_resp)
    sintomas: text("sintomas"),
    justificativaInternacao: text("justificativa_internacao"),
    resultadosProvas: text("resultados_provas"),
    diagnosticoInicial: text("diagnostico_inicial"),
    responsavelId: uuid("responsavel_id").references(() => cidadao.id),
    admitidoEm: timestamp("admitido_em", { withTimezone: true }).defaultNow().notNull(),
    altaEm: timestamp("alta_em", { withTimezone: true }),
    motivoAlta: text("motivo_alta"), // MELHORADO, CURADO, TRANSFERENCIA, EVASAO, OBITO, OUTROS
    motivoSaidaSih: text("motivo_saida_sih"), // tipo de saída da tabela do SIH (2 dígitos), usado na AIH
    tipoObito: integer("tipo_obito"), // 1 menos de 48 h, 2 mais de 48 h
    cidCausaMorte: text("cid_causa_morte"),
    cidPrincipalAlta: text("cid_principal_alta"), // diagnóstico principal definido na alta (vai para a AIH)
    observacaoAlta: text("observacao_alta"),
    status: text("status").notNull().default("INTERNADO"), // INTERNADO, ALTA
    ...auditoria,
  },
  (t) => [
    index("internacao_cidadao").on(t.cidadaoId, t.admitidoEm),
    // um leito só pode ter uma internação ativa; um paciente também
    uniqueIndex("internacao_leito_ativo").on(t.leitoId).where(sql`status = 'INTERNADO'`),
    uniqueIndex("internacao_cidadao_ativa").on(t.cidadaoId).where(sql`status = 'INTERNADO'`),
  ],
);

export const salaCirurgica = pgTable(
  "sala_cirurgica",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    codigo: text("codigo").notNull(),
    nome: text("nome").notNull(),
    ativa: boolean("ativa").notNull().default(true),
    ...auditoria,
  },
  (t) => [uniqueIndex("sala_estab_codigo").on(t.estabelecimentoId, t.codigo)],
);

export const cirurgia = pgTable(
  "cirurgia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    salaId: uuid("sala_id").notNull().references(() => salaCirurgica.id),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    internacaoId: uuid("internacao_id").references(() => internacao.id),
    cirurgiaoId: uuid("cirurgiao_id").notNull().references(() => usuario.id),
    procedimento: text("procedimento").notNull(), // SIGTAP 10 dígitos
    cid10: text("cid10").notNull(),
    anestesia: text("anestesia").notNull(), // GERAL, RAQUI, PERIDURAL, LOCAL, SEDACAO
    inicioPrevisto: timestamp("inicio_previsto", { withTimezone: true }).notNull(),
    duracaoMin: integer("duracao_min").notNull(),
    status: text("status").notNull().default("AGENDADA"), // AGENDADA, EM_ANDAMENTO, CONCLUIDA, CANCELADA
    checklistEntrada: boolean("checklist_entrada").notNull().default(false), // lista de verificação de segurança cirúrgica (OMS)
    checklistPausa: boolean("checklist_pausa").notNull().default(false),
    checklistSaida: boolean("checklist_saida").notNull().default(false),
    iniciadaEm: timestamp("iniciada_em", { withTimezone: true }),
    concluidaEm: timestamp("concluida_em", { withTimezone: true }),
    motivoCancelamento: text("motivo_cancelamento"),
    ...auditoria,
  },
  (t) => [index("cirurgia_sala_inicio").on(t.salaId, t.inicioPrevisto), index("cirurgia_cidadao").on(t.cidadaoId)],
);

export const utiEscore = pgTable(
  "uti_escore",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    internacaoId: uuid("internacao_id").notNull().references(() => internacao.id),
    tipo: text("tipo").notNull(), // SOFA, APACHE2, GLASGOW
    valor: integer("valor").notNull(),
    registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
    registradoEm: timestamp("registrado_em", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("uti_escore_internacao").on(t.internacaoId, t.registradoEm)],
);

/** Dados exigidos pela AIH (SISAIH01) além da internação: um registro por internação. */
export const aih = pgTable(
  "aih",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    internacaoId: uuid("internacao_id").notNull().references(() => internacao.id),
    numeroAih: text("numero_aih").notNull(), // 13 dígitos
    orgaoEmissor: text("orgao_emissor").notNull(),
    municipioHospital: text("municipio_hospital").notNull(), // IBGE 6 dígitos
    especialidade: text("especialidade").notNull(), // tabela ESPEC_AIH (ex.: 03 clínicos)
    modalidade: text("modalidade").notNull().default("02"), // 02 hospitalar
    dataEmissao: date("data_emissao").notNull(),
    procedimentoRealizado: text("procedimento_realizado").notNull(),
    motivoSaida: text("motivo_saida").notNull(), // código de 2 dígitos da tabela do SISAIH01
    docMedicoSolicitante: text("doc_medico_solicitante").notNull(), // CPF (11) ou CNS (15)
    docMedicoResponsavel: text("doc_medico_responsavel").notNull(),
    docDiretorClinico: text("doc_diretor_clinico").notNull(),
    docAutorizador: text("doc_autorizador").notNull(),
    racaCor: text("raca_cor").notNull(), // 01..05
    nacionalidade: text("nacionalidade").notNull().default("010"),
    tipoLogradouro: text("tipo_logradouro").notNull(), // código da tabela TB_LOGRADOURO
    logradouro: text("logradouro").notNull(),
    numeroEndereco: text("numero_endereco").notNull(),
    complemento: text("complemento"),
    bairro: text("bairro").notNull(),
    municipioResidencia: text("municipio_residencia").notNull(),
    uf: text("uf").notNull(),
    cep: text("cep"),
    prontuario: text("prontuario").notNull(),
    telefone: text("telefone").notNull().default(""), // DDD + número (11 dígitos)
    cboProfissional: text("cbo_profissional").notNull().default(""), // CBO do médico responsável (executor do procedimento)
    nomeResponsavel: text("nome_responsavel").notNull(),
    ...auditoria,
  },
  (t) => [uniqueIndex("aih_internacao").on(t.internacaoId), uniqueIndex("aih_numero").on(t.numeroAih)],
);

export const notificacao = pgTable(
  "notificacao",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    notificadorId: uuid("notificador_id").notNull().references(() => usuario.id),
    cid10: text("cid10").notNull(), // agravo notificado
    prazo: text("prazo").notNull(), // IMEDIATA (até 24h) ou SEMANAL
    classificacao: text("classificacao").notNull().default("SUSPEITO"), // SUSPEITO, CONFIRMADO, DESCARTADO
    dataSintomas: date("data_sintomas").notNull(),
    dataNotificacao: date("data_notificacao").notNull(),
    observacao: text("observacao").notNull().default(""),
    encerradaEm: timestamp("encerrada_em", { withTimezone: true }),
    // investigação do caso (SIGSS tb_sinan: sina_caso_investigado, sina_dt_investigacao, sina_result_investigacao)
    investigado: boolean("investigado").notNull().default(false),
    dataInvestigacao: date("data_investigacao"),
    resultadoInvestigacao: text("resultado_investigacao"),
    ...auditoria,
  },
  (t) => [
    index("notificacao_data").on(t.dataNotificacao),
    // evita notificar duas vezes o mesmo agravo para o mesmo paciente no mesmo dia
    uniqueIndex("notificacao_duplicada").on(t.cidadaoId, t.cid10, t.dataNotificacao).where(sql`excluido_em is null`),
  ],
);

export const exameLab = pgTable(
  "exame_lab",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    solicitanteId: uuid("solicitante_id").notNull().references(() => usuario.id),
    procedimento: text("procedimento").notNull(), // SIGTAP (10 dígitos)
    nomeExame: text("nome_exame").notNull(), // nome do procedimento na SIGTAP, congelado no pedido
    status: text("status").notNull().default("SOLICITADO"), // SOLICITADO, COLETADO, RESULTADO, ENTREGUE, CANCELADO
    material: text("material"), // material de coleta (sangue, urina, fezes...)
    entregueEm: timestamp("entregue_em", { withTimezone: true }),
    motivoCancelamento: text("motivo_cancelamento"),
    coletadoEm: timestamp("coletado_em", { withTimezone: true }),
    resultado: text("resultado"),
    unidade: text("unidade"),
    referencia: text("referencia"),
    criticidade: text("criticidade").notNull().default("NORMAL"), // SIGSS tb_crit_exame: NORMAL, GESTANTE, URGENCIA (prioridade na fila do laboratório)
    metodo: text("metodo"), // método do exame (SIGSS lbrs_metodo: ex. AUTOMATIZADO, ENZIMATICO-TRINDER); impresso no laudo
    resultadoPorId: uuid("resultado_por_id").references(() => usuario.id),
    resultadoEm: timestamp("resultado_em", { withTimezone: true }),
    tipo: text("tipo").notNull().default("LABORATORIAL"), // LABORATORIAL (02.02) ou IMAGEM (02.* fora 02.02)
    dataPrevista: date("data_prevista"),
    horaPrevista: text("hora_prevista"),
    prestadorDestino: text("prestador_destino"),
    laudoTexto: text("laudo_texto"),
    avaliadoPorId: uuid("avaliado_por_id").references(() => usuario.id),
    avaliadoEm: timestamp("avaliado_em", { withTimezone: true }),
    ...auditoria,
  },
  (t) => [index("exame_lab_cidadao").on(t.cidadaoId, t.criadoEm), index("exame_lab_status").on(t.estabelecimentoId, t.status)],
);

/**
 * Modelo de laudo por exame (SIGSS tb_lab_laudo_linhas_padrao): as linhas (parâmetros) que o laboratório preenche para cada procedimento SIGTAP,
 * com unidade e, em `labModeloReferencia`, o valor de referência por faixa de idade (em dias) e sexo.
 */
export const labModeloLinha = pgTable("lab_modelo_linha", {
  id: uuid("id").primaryKey().defaultRandom(),
  procedimento: text("procedimento").notNull(), // SIGTAP, 10 dígitos
  ordem: integer("ordem").notNull(),
  campo: text("campo").notNull(), // nome do parâmetro (ex.: HEMOGLOBINA)
  identacao: integer("identacao").notNull().default(0),
  digitavel: boolean("digitavel").notNull().default(true), // falso = título/rótulo, sem valor
  unidade: text("unidade"),
  valorPadrao: text("valor_padrao"),
  negrito: boolean("negrito").notNull().default(false),
  ...auditoria,
}, (t) => [uniqueIndex("lab_modelo_linha_unica").on(t.procedimento, t.ordem).where(sql`${t.excluidoEm} is null`)]);

export const labModeloReferencia = pgTable("lab_modelo_referencia", {
  id: uuid("id").primaryKey().defaultRandom(),
  linhaId: uuid("linha_id").notNull().references(() => labModeloLinha.id),
  idadeMinDias: integer("idade_min_dias").notNull().default(0),
  idadeMaxDias: integer("idade_max_dias").notNull().default(43800), // 120 anos
  sexo: text("sexo").notNull().default("A"), // A (ambos), F, M
  texto: text("texto").notNull(), // como impresso no laudo (ex.: "40 a 474 U/L")
  minimo: numeric("minimo"), // limites numéricos (quando há) para marcar resultado fora da faixa
  maximo: numeric("maximo"),
}, (t) => [index("lab_modelo_referencia_linha").on(t.linhaId)]);

/** Linhas do resultado estruturado de um exame: cópia (campo, unidade, referência) do modelo no momento da liberação, imutável como o resultado. */
export const exameLabLinha = pgTable("exame_lab_linha", {
  id: uuid("id").primaryKey().defaultRandom(),
  exameId: uuid("exame_id").notNull().references(() => exameLab.id),
  ordem: integer("ordem").notNull(),
  campo: text("campo").notNull(),
  identacao: integer("identacao").notNull().default(0),
  negrito: boolean("negrito").notNull().default(false),
  valor: text("valor"), // nulo nas linhas de título
  unidade: text("unidade"),
  referencia: text("referencia"),
  alterado: boolean("alterado"), // fora da faixa numérica de referência; nulo quando não dá para decidir
}, (t) => [uniqueIndex("exame_lab_linha_ordem").on(t.exameId, t.ordem)]);

/** Vigilância sanitária (SIGSS: tb_visa_contribuinte): estabelecimento ou pessoa fiscalizada pela VISA. */
export const visaEstabelecimento = pgTable("visa_estabelecimento", {
  id: uuid("id").primaryKey().defaultRandom(),
  tipoPessoa: text("tipo_pessoa").notNull(), // F ou J
  nome: text("nome").notNull(), // razão social ou nome da pessoa
  documento: text("documento"), // CPF ou CNPJ, só dígitos
  nomeFantasia: text("nome_fantasia"),
  proprietario: text("proprietario"),
  contador: text("contador"),
  inscricaoMunicipal: text("inscricao_municipal"),
  alvara: text("alvara"),
  areaM2: numeric("area_m2", { precision: 10, scale: 2 }),
  inicioAtividade: date("inicio_atividade"),
  cnaes: text("cnaes").array().notNull().default(sql`'{}'::text[]`),
  contato: text("contato"),
  email: text("email"),
  telefone1: text("telefone1"),
  telefone2: text("telefone2"),
  cep: text("cep"),
  logradouro: text("logradouro"),
  numero: text("numero"),
  complemento: text("complemento"),
  bairro: text("bairro"),
  ativo: boolean("ativo").notNull().default(true),
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [uniqueIndex("visa_estabelecimento_documento").on(t.documento).where(sql`${t.documento} is not null and ${t.excluidoEm} is null`), index("visa_estabelecimento_nome").on(t.nome)]);

/** Visita dos agentes de vigilância sanitária (SIGSS: tb_visa_visita_agente): agenda, realização com procedimentos SIGTAP (01.02) e agentes. */
export const visaVisita = pgTable("visa_visita", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoVisaId: uuid("estabelecimento_visa_id").notNull().references(() => visaEstabelecimento.id),
  unidadeId: uuid("unidade_id").notNull().references(() => estabelecimento.id),
  data: date("data").notNull(),
  hora: text("hora"), // HH:MM
  situacao: text("situacao").notNull(), // AGENDADA, REALIZADA, CANCELADA
  processo: text("processo"),
  observacao: text("observacao"),
  agentes: uuid("agentes").array().notNull().default(sql`'{}'::uuid[]`),
  ...auditoria,
}, (t) => [index("visa_visita_unidade_data").on(t.unidadeId, t.data)]);

export const visaVisitaItem = pgTable("visa_visita_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  visitaId: uuid("visita_id").notNull().references(() => visaVisita.id),
  procedimento: text("procedimento").notNull(), // SIGTAP (10 dígitos)
  executorId: uuid("executor_id").notNull().references(() => usuario.id),
  observacao: text("observacao"),
}, (t) => [index("visa_visita_item_visita").on(t.visitaId)]);

/**
 * Laudo para solicitação de APAC (SIGSS tb_atco_apac): procedimento principal e até 5 secundários (SIGTAP) com quantidade, CIDs e justificativa,
 * emitido a partir do atendimento. A autorização e o faturamento da APAC acontecem fora (instrumento próprio).
 */
export const laudoApac = pgTable("laudo_apac", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
  procedimentoPrincipal: text("procedimento_principal").notNull(),
  quantidadePrincipal: integer("quantidade_principal").notNull().default(1),
  secundarios: jsonb("secundarios").$type<{ procedimento: string; quantidade: number }[]>().notNull().default(sql`'[]'::jsonb`),
  cidPrincipal: text("cid_principal"),
  cidSecundario: text("cid_secundario"),
  cidCausa: text("cid_causa"),
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [index("laudo_apac_cidadao").on(t.cidadaoId, t.criadoEm)]);

/**
 * Marcadores de consumo alimentar (SIGSS tb_ficha_consumo_alimentar; ficha e-SUS "Marcadores de Consumo Alimentar"): um questionário por faixa etária
 * (menor de 6 meses, 6 a 23 meses, 2 anos ou mais) respondido no atendimento. `respostas` guarda (pergunta, resposta) nos códigos oficiais do e-SUS.
 */
export const consumoAlimentar = pgTable("consumo_alimentar", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  data: date("data").notNull(),
  faixa: text("faixa").notNull(), // MENOR_6M, DE_6_A_23M, MAIOR_2A (pela idade na data)
  localAtendimento: integer("local_atendimento").notNull().default(1), // domínio LEDI 1–10 (1 = UBS)
  respostas: jsonb("respostas").$type<{ pergunta: number; resposta?: number; multipla?: number[] }[]>().notNull(),
  ...auditoria,
}, (t) => [uniqueIndex("consumo_alimentar_dia").on(t.cidadaoId, t.data).where(sql`${t.excluidoEm} is null`), index("consumo_alimentar_unidade").on(t.estabelecimentoId, t.data)]);

/**
 * Catálogos da vacinação (SIGSS tb_pni_*): imunobiológicos (código RNDS), doses, estratégias, grupos de atendimento, locais e vias de aplicação, fabricantes (código do Ministério) e lotes.
 * O vacinador escolhe de listas em vez de digitar códigos; o servidor confere os códigos informados contra estes catálogos.
 */
export const pniImunobiologico = pgTable("pni_imunobiologico", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull(), sigla: text("sigla"), aplicavelGestante: boolean("aplicavel_gestante").notNull().default(false) });
export const pniDose = pgTable("pni_dose", { codigo: text("codigo").primaryKey(), descricao: text("descricao").notNull() });
export const pniEstrategia = pgTable("pni_estrategia", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull() });
export const pniGrupoAtendimento = pgTable("pni_grupo_atendimento", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull() });
export const pniLocalAplicacao = pgTable("pni_local_aplicacao", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull() });
export const pniViaAdministracao = pgTable("pni_via_administracao", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull() });
export const pniProdutor = pgTable("pni_produtor", { codigo: text("codigo").primaryKey(), nome: text("nome").notNull() });
export const pniLote = pgTable("pni_lote", {
  id: uuid("id").primaryKey().defaultRandom(),
  imunobiologico: text("imunobiologico").notNull().references(() => pniImunobiologico.codigo),
  lote: text("lote").notNull(),
  validade: date("validade"),
  produtorCodigo: text("produtor_codigo").references(() => pniProdutor.codigo),
  ativo: boolean("ativo").notNull().default(true),
}, (t) => [uniqueIndex("pni_lote_unico").on(t.imunobiologico, t.lote, sql`coalesce(${t.validade}, '1900-01-01')`)]);

/** Faixa etária das regras vacinais (SIGSS tb_pni_faixa_etaria): início e fim em anos, meses e dias completos, ambos inclusivos (fim 999 anos = sem limite). */
export const pniFaixaEtaria = pgTable("pni_faixa_etaria", {
  id: integer("id").primaryKey(), // id do SIGSS
  descricao: text("descricao").notNull(),
  iniAnos: integer("ini_anos").notNull(), iniMeses: integer("ini_meses").notNull(), iniDias: integer("ini_dias").notNull(),
  fimAnos: integer("fim_anos").notNull(), fimMeses: integer("fim_meses").notNull(), fimDias: integer("fim_dias").notNull(),
});
/**
 * Regra vacinal (SIGSS tb_pni_regra_vacinal): a dose do imunobiológico é prevista para a faixa etária (e estratégia, quando houver); `minDiasDoseAnterior` é o intervalo mínimo desde a dose
 * anterior do mesmo imunobiológico; `diasAprazamento` e `doseAprazamento` dão a data e a dose seguintes. Tipo do SIGSS: E (elegibilidade), A (adicional) ou S.
 */
export const pniRegra = pgTable("pni_regra", {
  id: uuid("id").primaryKey().defaultRandom(),
  imunobiologico: text("imunobiologico").notNull().references(() => pniImunobiologico.codigo),
  dose: text("dose").notNull().references(() => pniDose.codigo),
  faixaId: integer("faixa_id").references(() => pniFaixaEtaria.id),
  estrategia: text("estrategia").references(() => pniEstrategia.codigo),
  tipo: text("tipo").notNull(),
  diasAprazamento: integer("dias_aprazamento"),
  doseAprazamento: text("dose_aprazamento").references(() => pniDose.codigo),
  minDiasDoseAnterior: integer("min_dias_dose_anterior"),
}, (t) => [index("pni_regra_imunobiologico").on(t.imunobiologico, t.dose)]);
/** Incompatibilidade entre imunobiológicos (SIGSS tb_pni_incompatibilidade): intervalo mínimo em dias entre as duas aplicações. */
export const pniIncompatibilidade = pgTable("pni_incompatibilidade", {
  id: uuid("id").primaryKey().defaultRandom(),
  imunobiologico: text("imunobiologico").notNull().references(() => pniImunobiologico.codigo),
  incompativel: text("incompativel").notNull().references(() => pniImunobiologico.codigo),
  minDias: integer("min_dias").notNull(),
}, (t) => [uniqueIndex("pni_incompatibilidade_par").on(t.imunobiologico, t.incompativel)]);

/**
 * Número do prontuário do paciente em cada unidade (SIGSS tb_isen_info_prontuario: ex. "46397-0"), usado para localizar o paciente na recepção. Um por paciente e unidade;
 * o número não repete dentro da unidade.
 */
export const prontuarioNumero = pgTable("prontuario_numero", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  numero: text("numero").notNull(),
  ...auditoria,
}, (t) => [
  uniqueIndex("prontuario_numero_cidadao_unidade").on(t.cidadaoId, t.estabelecimentoId).where(sql`${t.excluidoEm} is null`),
  uniqueIndex("prontuario_numero_unidade_numero").on(t.estabelecimentoId, t.numero).where(sql`${t.excluidoEm} is null`),
]);

/** Domínios do cadastro pessoal (SIGSS def_estado_civil, def_grau_instrucao, def_orgaos_emissores_rg, tb_religiao): tipo ESTADO_CIVIL, GRAU_INSTRUCAO, ORGAO_EMISSOR, RELIGIAO ou SITUACAO_FAMILIAR. */
export const dominioPessoal = pgTable("dominio_pessoal", {
  tipo: text("tipo").notNull(),
  codigo: text("codigo").notNull(),
  nome: text("nome").notNull(),
}, (t) => [primaryKey({ columns: [t.tipo, t.codigo] })]);

/** Etnias indígenas (SIGSS tb_etnia): código de 4 caracteres usado no BPA-I e na AIH. */
export const etnia = pgTable("etnia", {
  codigo: text("codigo").primaryKey(),
  nome: text("nome").notNull(),
});

/** Catálogo CID-10 (SIGSS tb_cid): categorias (3 caracteres) e subcategorias (4), código sem ponto. Usado na busca por código ou descrição e para mostrar o nome do diagnóstico. */
export const cid10 = pgTable("cid10", {
  codigo: text("codigo").primaryKey(),
  descricao: text("descricao").notNull(),
});

/** Catálogo CIAP-2 (SIGSS tb_ciap): título, componente e CID-10 correspondente. */
export const ciap2 = pgTable("ciap2", {
  codigo: text("codigo").primaryKey(),
  titulo: text("titulo").notNull(),
  componente: text("componente"),
  cid: text("cid"),
});

/** Protocolo de classificação de risco (SIGSS tb_protcol_manchester): fluxograma por queixa de apresentação, com os discriminadores de cada cor. */
export const protocoloRisco = pgTable("protocolo_risco", {
  codigo: text("codigo").primaryKey(), // "01".."52"
  nome: text("nome").notNull(), // queixa de apresentação (ex.: Dor abdominal)
  vermelho: text("vermelho").array().notNull().default(sql`'{}'::text[]`),
  laranja: text("laranja").array().notNull().default(sql`'{}'::text[]`),
  amarelo: text("amarelo").array().notNull().default(sql`'{}'::text[]`),
  verde: text("verde").array().notNull().default(sql`'{}'::text[]`),
  azul: text("azul").array().notNull().default(sql`'{}'::text[]`),
  sinaisAlerta: text("sinais_alerta"),
});

/** Classes (grupos) de produto (SIGSS tb_grupos_produtos): 32 grupos, entre eles medicamento, material médico-hospitalar, odontológico, limpeza e escritório. */
export const produtoClasse = pgTable("produto_classe", {
  codigo: text("codigo").primaryKey(),
  nome: text("nome").notNull(),
  medicamento: boolean("medicamento").notNull().default(false),
});

export const senha = pgTable(
  "senha",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    dia: date("dia").notNull(),
    prioridade: boolean("prioridade").notNull().default(false),
    numero: integer("numero").notNull(), // sequencial por estabelecimento/dia/tipo
    status: text("status").notNull().default("AGUARDANDO"), // AGUARDANDO, CHAMADA, ATENDIDA, AUSENTE
    guiche: text("guiche"),
    emitidaEm: timestamp("emitida_em", { withTimezone: true }).defaultNow().notNull(),
    chamadaEm: timestamp("chamada_em", { withTimezone: true }),
    ...auditoria,
  },
  (t) => [
    uniqueIndex("senha_numero_unico").on(t.estabelecimentoId, t.dia, t.prioridade, t.numero),
    index("senha_fila").on(t.estabelecimentoId, t.dia, t.status),
  ],
);

export const encaminhamento = pgTable(
  "encaminhamento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    origemId: uuid("origem_id").notNull().references(() => estabelecimento.id),
    solicitanteId: uuid("solicitante_id").notNull().references(() => usuario.id),
    especialidade: text("especialidade").notNull(),
    procedimento: text("procedimento"), // SIGTAP (consulta/exame solicitado), opcional
    cid10: text("cid10").notNull(),
    risco: text("risco").notNull(), // VERMELHO, AMARELO, VERDE, AZUL
    justificativa: text("justificativa").notNull(),
    status: text("status").notNull().default("PENDENTE"), // PENDENTE, AGENDADO, REALIZADO, CANCELADO
    destino: text("destino"),
    dataAgendada: date("data_agendada"),
    motivoCancelamento: text("motivo_cancelamento"),
    ...auditoria,
  },
  (t) => [index("encaminhamento_fila").on(t.status, t.risco, t.criadoEm), index("encaminhamento_cidadao").on(t.cidadaoId)],
);

export const evolucao = pgTable(
  "evolucao",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    internacaoId: uuid("internacao_id").notNull().references(() => internacao.id),
    autorId: uuid("autor_id").notNull().references(() => usuario.id),
    tipo: text("tipo").notNull(), // MEDICA, ENFERMAGEM
    texto: text("texto").notNull(),
    ...auditoria,
  },
  (t) => [index("evolucao_internacao").on(t.internacaoId, t.criadoEm)],
);

export const prescricaoItem = pgTable(
  "prescricao_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    internacaoId: uuid("internacao_id").notNull().references(() => internacao.id),
    prescritorId: uuid("prescritor_id").notNull().references(() => usuario.id),
    produtoId: uuid("produto_id").references(() => produto.id),
    tipo: text("tipo").notNull().default("MEDICAMENTO"), // SIGSS hopm_tipo: M medicamento, O ordem de cuidado/observação (texto livre), A prescrição de alta (para casa; não se administra no hospital)
    descricao: text("descricao").notNull(), // medicamento/cuidado
    dose: text("dose").notNull(),
    via: text("via").notNull(),
    frequencia: text("frequencia").notNull(), // ex.: 8/8h
    status: text("status").notNull().default("ATIVA"), // ATIVA, SUSPENSA
    suspensaPorId: uuid("suspensa_por_id").references(() => usuario.id),
    motivoSuspensao: text("motivo_suspensao"),
    ...auditoria,
  },
  (t) => [index("prescricao_internacao").on(t.internacaoId, t.status)],
);

export const administracaoDose = pgTable(
  "administracao_dose",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    prescricaoItemId: uuid("prescricao_item_id").notNull().references(() => prescricaoItem.id),
    internacaoId: uuid("internacao_id").notNull().references(() => internacao.id),
    administradoPorId: uuid("administrado_por_id").notNull().references(() => usuario.id),
    administradoEm: timestamp("administrado_em", { withTimezone: true }).defaultNow().notNull(),
    observacao: text("observacao").notNull().default(""),
    ...auditoria,
  },
  (t) => [index("administracao_item").on(t.prescricaoItemId, t.administradoEm)],
);

// Receituário ambulatorial: uma receita tem vários medicamentos. Número sequencial por estabelecimento.
export const receita = pgTable(
  "receita",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
    emitidaEm: date("emitida_em").notNull(),
    validadeDias: integer("validade_dias").notNull().default(30),
    usoContinuo: boolean("uso_continuo").notNull().default(false),
    tipo: text("tipo").notNull().default("COMUM"), // SIGSS tb_tipo_receita: COMUM, ESPECIAL, 2_VIAS, FORMULARIO_AMARELA, OUTRO, CONTROLE_ESPECIAL, ANTIMICROBIANO
    ...auditoria,
  },
  (t) => [index("receita_cidadao").on(t.cidadaoId, t.emitidaEm), index("receita_atendimento").on(t.atendimentoId)],
);

export const receitaItem = pgTable(
  "receita_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    receitaId: uuid("receita_id").notNull().references(() => receita.id),
    produtoId: uuid("produto_id").references(() => produto.id), // quando o medicamento está no estoque
    medicamento: text("medicamento").notNull(),
    concentracao: text("concentracao"),
    posologia: text("posologia").notNull(),
    viaAdministracao: text("via_administracao"), // coluna "Via(s) de Administração" da prescrição do SIGSS
    frequenciaDuracao: text("frequencia_duracao"), // coluna "Frequência / Duração" (ex.: 8/8 h por 7 dias)
    quantidade: integer("quantidade").notNull(),
  },
  (t) => [index("receita_item_receita").on(t.receitaId)],
);

// Triagem de enfermagem / sinais vitais e antropometria (alimenta as medições da ficha e-SUS).
export const triagem = pgTable(
  "triagem",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    profissionalDestinoId: uuid("profissional_destino_id").references(() => usuario.id), // SIGSS agco.prsa_idp: profissional escolhido na triagem para atender o paciente
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
    agendamentoId: uuid("agendamento_id").references(() => agendamento.id), // SIGSS trie.agco_idp: consulta gerada/vinculada pelo encaminhamento da triagem
    medidaEm: timestamp("medida_em", { withTimezone: true }).notNull(),
    pesoKg: numeric("peso_kg", { precision: 6, scale: 2 }),
    alturaCm: numeric("altura_cm", { precision: 5, scale: 1 }),
    temperaturaC: numeric("temperatura_c", { precision: 4, scale: 1 }),
    paSistolica: integer("pa_sistolica"),
    paDiastolica: integer("pa_diastolica"),
    frequenciaCardiaca: integer("frequencia_cardiaca"),
    frequenciaRespiratoria: integer("frequencia_respiratoria"),
    saturacaoO2: integer("saturacao_o2"),
    glicemia: integer("glicemia"),
    glicemiaTipo: integer("glicemia_tipo"), // domínio do e-SUS: 0 jejum, 1 pós-prandial, 2 pré-prandial, 3 não especificado; nulo = não informado (registros antigos)
    perimetroCefalicoCm: numeric("perimetro_cefalico_cm", { precision: 4, scale: 1 }),
    cinturaCm: numeric("cintura_cm", { precision: 5, scale: 1 }),
    quadrilCm: numeric("quadril_cm", { precision: 5, scale: 1 }),
    reguaDor: integer("regua_dor"), // 0 a 10
    risco: text("risco"), // classificação de risco da triagem: EMERGENCIA, MUITO_URGENTE, URGENTE, POUCO_URGENTE, NORMAL
    protocoloCodigo: text("protocolo_codigo"), // fluxograma de classificação (tabela protocolo_risco), SIGSS pman_id
    sintomas: text("sintomas"), // discriminadores observados, separados por " # " (SIGSS trie_pman_sintomas)
    observacao: text("observacao"),
    ...auditoria,
  },
  (t) => [
    index("triagem_cidadao").on(t.cidadaoId, t.medidaEm),
    index("triagem_destino").on(t.estabelecimentoId, t.profissionalDestinoId, t.medidaEm),
  ],
);

// Diagnósticos adicionais do atendimento (o CID principal continua em atendimento.cid10; o BPA usa só o principal, o e-SUS envia todos).
export const atendimentoDiagnostico = pgTable(
  "atendimento_diagnostico",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    atendimentoId: uuid("atendimento_id").notNull().references(() => atendimento.id),
    cid10: text("cid10").notNull(), // sem ponto, ex.: J069
    situacao: text("situacao").notNull().default("CONFIRMADO"), // CONFIRMADO, PRESUMIDO
  },
  (t) => [uniqueIndex("atendimento_diagnostico_unico").on(t.atendimentoId, t.cid10)],
);

// Plano de tratamento odontológico: procedimentos SIGTAP por dente (numeração FDI) e face.
export const planoOdonto = pgTable(
  "plano_odonto",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    inicio: date("inicio").notNull(),
    fim: date("fim"),
    situacao: text("situacao").notNull().default("EM_ANDAMENTO"), // PREVISTO, EM_ANDAMENTO, FINALIZADO, CANCELADO, ABANDONADO
    ...auditoria,
  },
  (t) => [index("plano_odonto_cidadao").on(t.cidadaoId, t.inicio)],
);

// Odontograma do plano: só os dentes com algo a registrar (ausente, extraído, extração prevista, raio-X, sulco pigmentado); dente não listado = presente e sem achado.
export const planoOdontoDente = pgTable(
  "plano_odonto_dente",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planoId: uuid("plano_id").notNull().references(() => planoOdonto.id),
    dente: integer("dente").notNull(), // FDI
    ausente: boolean("ausente").notNull().default(false),
    extraido: boolean("extraido").notNull().default(false),
    extracaoPrevista: boolean("extracao_prevista").notNull().default(false),
    raioX: boolean("raio_x").notNull().default(false),
    sulcoPigmentado: boolean("sulco_pigmentado").notNull().default(false),
  },
  (t) => [uniqueIndex("plano_odonto_dente_unico").on(t.planoId, t.dente)],
);

export const planoOdontoProcedimento = pgTable(
  "plano_odonto_procedimento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planoId: uuid("plano_id").notNull().references(() => planoOdonto.id),
    procedimento: text("procedimento").notNull(), // SIGTAP (10 dígitos)
    dente: integer("dente"), // FDI; nulo = procedimento geral (ex.: profilaxia)
    face: text("face"), // M, D, V, L, P, O, I
    sextante: text("sextante"), // S1 a S6 (SIGSS podo_sextante: procedimentos periodontais por sextante; nunca junto com dente)
    dataPrevista: date("data_prevista"),
    situacao: text("situacao").notNull().default("PREVISTO"), // PREVISTO, EM_ANDAMENTO, FINALIZADO, CANCELADO
    observacao: text("observacao"),
  },
  (t) => [index("plano_odonto_proc_plano").on(t.planoId)],
);

// Visita domiciliar (agente comunitário de saúde e equipes): motivos são chaves de MOTIVOS_VISITA (src/server/visita.ts).
export const visitaDomiciliar = pgTable(
  "visita_domiciliar",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    dataVisita: date("data_visita").notNull(),
    turno: integer("turno"), // 1 manhã, 2 tarde, 3 noite
    desfecho: integer("desfecho").notNull().default(1), // 1 realizada, 2 recusada, 3 ausente
    motivos: text("motivos").array().notNull().default([]),
    observacao: text("observacao"),
    horaInicio: text("hora_inicio"), // HH:MM
    horaFim: text("hora_fim"),
    riscoDengue: boolean("risco_dengue").notNull().default(false),
    novaConstrucao: boolean("nova_construcao").notNull().default(false),
    higiene: text("higiene"), // BOA, REGULAR, RUIM
    conservacao: text("conservacao"), // BOA, REGULAR, RUIM
    compartilhada: boolean("compartilhada").notNull().default(false), // visita com outro profissional
    ...auditoria,
  },
  (t) => [index("visita_cidadao").on(t.cidadaoId, t.dataVisita), index("visita_unidade").on(t.estabelecimentoId, t.dataVisita)],
);

// Pronto-atendimento/observação: evolução de enfermagem e medicação prescrita/administrada FORA de internação
// (na internação continuam evolucao, prescricao_item e administracao_dose).
export const registroEnfermagem = pgTable(
  "registro_enfermagem",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    autorId: uuid("autor_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
    registradoEm: timestamp("registrado_em", { withTimezone: true }).notNull(),
    texto: text("texto").notNull(),
    ...auditoria,
  },
  (t) => [index("registro_enf_cidadao").on(t.cidadaoId, t.registradoEm)],
);

export const medicacaoAtendimento = pgTable(
  "medicacao_atendimento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    prescritorId: uuid("prescritor_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
    prescritaEm: timestamp("prescrita_em", { withTimezone: true }).notNull(),
    medicamento: text("medicamento").notNull(),
    posologia: text("posologia").notNull(),
    via: text("via"),
    status: text("status").notNull().default("ATIVA"), // ATIVA, SUSPENSA
    ...auditoria,
  },
  (t) => [index("medicacao_atend_cidadao").on(t.cidadaoId, t.prescritaEm)],
);

export const medicacaoDose = pgTable(
  "medicacao_dose",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicacaoId: uuid("medicacao_id").notNull().references(() => medicacaoAtendimento.id),
    administradaEm: timestamp("administrada_em", { withTimezone: true }).notNull(),
    administradaPorId: uuid("administrada_por_id").references(() => usuario.id), // nulo no histórico migrado (o sistema antigo não guardava)
  },
  (t) => [index("medicacao_dose_medicacao").on(t.medicacaoId, t.administradaEm)],
);

// Pedido de distribuição: uma unidade pede produtos a outra (ex.: UBS → central de abastecimento). O atendimento transfere lotes (FEFO).
export const pedidoDistribuicao = pgTable(
  "pedido_distribuicao",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    solicitanteId: uuid("solicitante_id").notNull().references(() => estabelecimento.id),
    fornecedorId: uuid("fornecedor_id").notNull().references(() => estabelecimento.id),
    solicitadoPorId: uuid("solicitado_por_id").notNull().references(() => usuario.id),
    solicitadoEm: timestamp("solicitado_em", { withTimezone: true }).notNull().defaultNow(),
    status: text("status").notNull().default("SOLICITADO"), // SOLICITADO, ATENDIDO, ATENDIDO_PARCIAL, CANCELADO
    observacao: text("observacao"),
    atendidoPorId: uuid("atendido_por_id").references(() => usuario.id),
    atendidoEm: timestamp("atendido_em", { withTimezone: true }),
    ...auditoria,
  },
  (t) => [index("pedido_dist_solicitante").on(t.solicitanteId, t.solicitadoEm), index("pedido_dist_fornecedor").on(t.fornecedorId, t.status)],
);

export const pedidoDistribuicaoItem = pgTable(
  "pedido_distribuicao_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pedidoId: uuid("pedido_id").notNull().references(() => pedidoDistribuicao.id),
    produtoId: uuid("produto_id").notNull().references(() => produto.id),
    quantidadeSolicitada: integer("quantidade_solicitada").notNull(),
    quantidadeAtendida: integer("quantidade_atendida").notNull().default(0),
  },
  (t) => [index("pedido_dist_item_pedido").on(t.pedidoId)],
);

// Território da atenção básica: equipes (INE), domicílios e famílias. Um cidadão pertence a no máximo uma família ativa.
export const equipe = pgTable(
  "equipe",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    ine: text("ine").notNull().unique(), // 10 dígitos
    nome: text("nome").notNull(),
    ativa: boolean("ativa").notNull().default(true),
    ...auditoria,
  },
);

/**
 * Membros da equipe (SIGSS tb_equipes_membros): profissional, microárea que cobre e período de atuação. O INE da equipe ativa do profissional vai no cabeçalho das fichas do e-SUS,
 * que é o que atribui a produção à equipe nos indicadores.
 */
export const equipeMembro = pgTable("equipe_membro", {
  id: uuid("id").primaryKey().defaultRandom(),
  equipeId: uuid("equipe_id").notNull().references(() => equipe.id),
  usuarioId: uuid("usuario_id").notNull().references(() => usuario.id),
  microarea: text("microarea"), // 2 dígitos
  equipeMinima: boolean("equipe_minima").notNull().default(false),
  entradaEm: date("entrada_em").notNull(),
  saidaEm: date("saida_em"),
  ...auditoria,
}, (t) => [uniqueIndex("equipe_membro_ativo").on(t.equipeId, t.usuarioId).where(sql`${t.saidaEm} is null and ${t.excluidoEm} is null`), index("equipe_membro_usuario").on(t.usuarioId)]);

export const domicilio = pgTable(
  "domicilio",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    equipeId: uuid("equipe_id").references(() => equipe.id),
    cep: text("cep"),
    logradouro: text("logradouro"),
    numero: text("numero"),
    complemento: text("complemento"),
    bairro: text("bairro"),
    microarea: text("microarea"), // 2 dígitos (00 = fora de área)
    tipoImovel: integer("tipo_imovel"), // código LEDI (tb_tipo_imovel)
    localizacao: integer("localizacao"), // id tb_tipo_localizacao do PEC: 83 urbana, 84 rural, 205 periurbana
    situacaoMoradia: integer("situacao_moradia"), // id tb_tipo_situacao_moradia do PEC (75–82, 204)
    ...auditoria,
  },
  (t) => [index("domicilio_estab").on(t.estabelecimentoId)],
);

export const familia = pgTable(
  "familia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    domicilioId: uuid("domicilio_id").notNull().references(() => domicilio.id),
    numero: text("numero"), // prontuário familiar
    bolsaFamilia: boolean("bolsa_familia").notNull().default(false),
    ativa: boolean("ativa").notNull().default(true),
    ...auditoria,
  },
  (t) => [index("familia_domicilio").on(t.domicilioId)],
);

export const familiaMembro = pgTable(
  "familia_membro",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    familiaId: uuid("familia_id").notNull().references(() => familia.id),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    responsavel: boolean("responsavel").notNull().default(false),
  },
  (t) => [uniqueIndex("familia_membro_unico").on(t.familiaId, t.cidadaoId), uniqueIndex("familia_um_responsavel").on(t.familiaId).where(sql`responsavel`), index("familia_membro_cidadao").on(t.cidadaoId)],
);

// Documentos anexados ao cidadão (PDF/imagem). O conteúdo fica em disco (ANEXOS_DIR), fora do banco; aqui só os metadados.
export const anexo = pgTable(
  "anexo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    estabelecimentoId: uuid("estabelecimento_id").references(() => estabelecimento.id),
    enviadoPorId: uuid("enviado_por_id").references(() => usuario.id),
    nome: text("nome").notNull(),
    descricao: text("descricao"),
    extensao: text("extensao").notNull(), // pdf, jpg, png
    tamanho: integer("tamanho").notNull(),
    sha256: text("sha256").notNull(),
    caminho: text("caminho").notNull(), // relativo a ANEXOS_DIR
    restrito: boolean("restrito").notNull().default(false), // só quem escreve no prontuário lê
    ...auditoria,
  },
  (t) => [index("anexo_cidadao").on(t.cidadaoId, t.criadoEm)],
);

/**
 * Livro-razão da produção ambulatorial (o que vai para o BPA do SIA). Uma linha = um procedimento executado por um
 * estabelecimento, com a competência em que será APRESENTADO. Alimentado ao finalizar atendimento, ao lançar resultado
 * de exame e pela migração do histórico. `chave` torna a gravação idempotente.
 */
export const producaoAmbulatorial = pgTable(
  "producao_ambulatorial",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chave: text("chave").notNull(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id), // quem EXECUTOU (CNES do BPA)
    cidadaoId: uuid("cidadao_id").references(() => cidadao.id),
    profissionalId: uuid("profissional_id").references(() => usuario.id),
    cnsProfissional: text("cns_profissional"),
    cbo: text("cbo"),
    data: date("data").notNull(),
    procedimento: text("procedimento").notNull(),
    quantidade: integer("quantidade").notNull().default(1),
    cid10: text("cid10"),
    origem: text("origem").notNull(), // ATENDIMENTO, EXAME, AGENDA, PROCEDIMENTO, ODONTO (legado)
    competenciaApresentacao: text("competencia_apresentacao").notNull(), // AAAAMM
    loteId: uuid("lote_id"), // envio_integracao que levou esta linha (preenchido ao fechar a competência)
    ...auditoria,
  },
  (t) => [
    uniqueIndex("producao_ambulatorial_chave").on(t.chave),
    index("producao_ambulatorial_competencia").on(t.estabelecimentoId, t.competenciaApresentacao),
  ],
);

/** Faixa de numeração de AIH autorizada ao município (cadastrada pelo administrador). Número = prefixo(5: UF+ano+tipo) + sequência(7) + DV. */
export const aihFaixa = pgTable("aih_faixa", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  prefixo: text("prefixo").notNull(), // 5 dígitos; o 5º (tipo) não pode ser 0
  seqInicio: integer("seq_inicio").notNull(),
  seqFim: integer("seq_fim").notNull(),
  proximo: integer("proximo").notNull(),
  ativa: boolean("ativa").notNull().default(true),
  ...auditoria,
});

/** Procedimentos secundários da AIH (slots 2 a 9 do SISAIH01): o principal fica em `aih.procedimentoRealizado`. */
export const aihProcedimento = pgTable("aih_procedimento", {
  id: uuid("id").primaryKey().defaultRandom(),
  aihId: uuid("aih_id").notNull().references(() => aih.id),
  procedimento: text("procedimento").notNull(),
  quantidade: integer("quantidade").notNull().default(1),
  ...auditoria,
}, (t) => [uniqueIndex("aih_procedimento_unico").on(t.aihId, t.procedimento)]);

/** Gestação acompanhada no pré-natal (SIGSS: tb_gestante). Uma ativa por cidadã. */
export const gestacao = pgTable("gestacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  dum: date("dum").notNull(),
  dpp: date("dpp").notNull(), // DUM + 280 dias
  risco: text("risco").notNull().default("HABITUAL"), // HABITUAL, INTERMEDIARIO, ALTO
  status: text("status").notNull().default("ATIVA"), // ATIVA, FINALIZADA
  gestacoesPrevias: integer("gestacoes_previas").notNull().default(0),
  partosVaginais: integer("partos_vaginais").notNull().default(0),
  cesareas: integer("cesareas").notNull().default(0),
  abortos: integer("abortos").notNull().default(0),
  desfecho: text("desfecho"), // PARTO_VAGINAL, PARTO_CESAREO, ABORTO, OUTRO
  desfechoEm: date("desfecho_em"),
  antecedentes: text("antecedentes").array().notNull().default(sql`'{}'::text[]`), // cardiopatia, diabetes, hipertensão... (SISPRENATAL prna_ac_*)
  fatoresRisco: text("fatores_risco").array().notNull().default(sql`'{}'::text[]`), // alcool, cigarro, hiv, ciur... (prna_ga_*)
  localParto: text("local_parto"), // HOSPITAL, DOMICILIO, OUTRO
  intercorrenciasParto: text("intercorrencias_parto").array().notNull().default(sql`'{}'::text[]`), // febre, hemorragia, infeccao, problema_mama
  gravidezPlanejada: boolean("gravidez_planejada"), // SIGSS prna "Gravidez planejada" (nulo = não informado)
  tipoGravidez: text("tipo_gravidez"), // UNICA, GEMELAR, TRIPLA_OU_MAIS, IGNORADO (SIGSS tb_tipo_gravidez)
  nascidosVivos: integer("nascidos_vivos").notNull().default(0), nascidosMortos: integer("nascidos_mortos").notNull().default(0), vivem: integer("vivem").notNull().default(0),
  rnMaior4500: integer("rn_maior_4500").notNull().default(0), mortosPrimeiraSemana: integer("mortos_primeira_semana").notNull().default(0),
  mortosAposPrimeiraSemana: integer("mortos_apos_primeira_semana").notNull().default(0), partosDomiciliares: integer("partos_domiciliares").notNull().default(0),
  desfechoMenosUmAno: boolean("desfecho_menos_um_ano"), // "Desfecho da última gestação aconteceu em menos de 1 ano?"
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [
  uniqueIndex("gestacao_ativa_cidadao").on(t.cidadaoId).where(sql`status = 'ATIVA'`),
  index("gestacao_unidade").on(t.estabelecimentoId, t.status),
]);

/** Consulta de pré-natal (SIGSS tb_prna_agco): acompanhamento clínico por consulta. Edema 0 (-), 1 (+), 2 (++), 3 (+++). */
export const gestacaoConsulta = pgTable("gestacao_consulta", {
  id: uuid("id").primaryKey().defaultRandom(),
  gestacaoId: uuid("gestacao_id").notNull().references(() => gestacao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  data: date("data").notNull(),
  edema: integer("edema"),
  alturaUterinaCm: numeric("altura_uterina_cm", { precision: 4, scale: 1 }),
  bcf: integer("bcf"), // batimentos cardíacos fetais por minuto
  movimentoFetal: boolean("movimento_fetal"),
  vacinaEmDia: boolean("vacina_em_dia"),
  risco: text("risco"), // risco gestacional na data da consulta (SIGSS prag_risco: 1 habitual, 2 intermediário, 3 alto); nulo nas consultas antigas
  ...auditoria,
}, (t) => [index("gestacao_consulta_gestacao").on(t.gestacaoId, t.data)]);

/** Estratificação de risco familiar (escala do SIGSS: tb_risco_familiar). Histórico por família. */
export const riscoFamiliar = pgTable("risco_familiar", {
  id: uuid("id").primaryKey().defaultRandom(),
  familiaId: uuid("familia_id").notNull().references(() => familia.id),
  data: date("data").notNull(),
  acamados: integer("acamados").notNull().default(0),
  deficientesFisicos: integer("deficientes_fisicos").notNull().default(0),
  deficientesMentais: integer("deficientes_mentais").notNull().default(0),
  desnutricao: integer("desnutricao").notNull().default(0),
  dependentesQuimicos: integer("dependentes_quimicos").notNull().default(0),
  desempregados: integer("desempregados").notNull().default(0),
  analfabetos: integer("analfabetos").notNull().default(0),
  menoresSeisMeses: integer("menores_seis_meses").notNull().default(0),
  maioresSetentaAnos: integer("maiores_setenta_anos").notNull().default(0),
  hipertensos: integer("hipertensos").notNull().default(0),
  diabeticos: integer("diabeticos").notNull().default(0),
  baixaCondicaoSaneamento: boolean("baixa_condicao_saneamento").notNull().default(false),
  moradoresPorComodo: integer("moradores_por_comodo").notNull().default(0),
  escore: integer("escore").notNull(),
  risco: text("risco").notNull(), // R1, R2, R3
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("risco_familiar_familia").on(t.familiaId, t.data)]);

/** Atestados e declarações (SIGSS: tb_atestados): afastamento, comparecimento, sanidade, licença-maternidade e isolamento. */
export const atestado = pgTable("atestado", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
  tipo: text("tipo").notNull(), // AFASTAMENTO, COMPARECIMENTO, SANIDADE, LICENCA_MATERNIDADE, ISOLAMENTO
  dias: integer("dias"),
  dataInicial: date("data_inicial").notNull(),
  dataFinal: date("data_final"),
  horaInicial: text("hora_inicial"),
  horaFinal: text("hora_final"),
  cid: text("cid"), // só impresso quando o paciente autoriza
  mostrarCid: boolean("mostrar_cid").notNull().default(false),
  apto: boolean("apto"), // sanidade
  acompanhante: text("acompanhante"), // comparecimento como acompanhante
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [index("atestado_cidadao").on(t.cidadaoId, t.criadoEm), index("atestado_unidade").on(t.estabelecimentoId, t.criadoEm)]);

/** Lista de problemas e condições do paciente (SIGSS: tb_problema + evolução). Situação como no e-SUS: ativo, latente, resolvido. */
export const problema = pgTable("problema", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  descricao: text("descricao").notNull(),
  cid10: text("cid10"),
  ciap: text("ciap"),
  situacao: text("situacao").notNull().default("ATIVO"), // ATIVO, LATENTE, RESOLVIDO
  inicioEm: date("inicio_em"),
  fimEm: date("fim_em"),
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [index("problema_cidadao").on(t.cidadaoId, t.situacao)]);

/** Estratificação de risco em saúde bucal (edição 3 do SIGSS): cada critério guarda os pontos da resposta; total e classe (BAIXO/MEDIO/ALTO) são calculados no servidor. */
export const riscoSaudeBucal = pgTable("risco_saude_bucal", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  criterios: jsonb("criterios").$type<Record<string, number>>().notNull(),
  pontos: integer("pontos").notNull(),
  risco: text("risco").notNull(), // BAIXO, MEDIO, ALTO
  crianca: boolean("crianca").notNull().default(false), // formulário de 0 a 5 anos usa corte de alto risco diferente
  ...auditoria,
}, (t) => [index("risco_bucal_cidadao").on(t.cidadaoId, t.criadoEm)]);

/** Plano de cuidados do paciente (SIGSS: tb_plano_cuidados): avaliação do cuidado compartilhado, com início e fim. */
export const planoCuidados = pgTable("plano_cuidados", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  tipo: text("tipo"),
  letramentoFuncional: text("letramento_funcional"),
  adesaoTerapeutica: text("adesao_terapeutica"),
  capacidadeAutocuidado: text("capacidade_autocuidado"),
  estagioMotivacional: text("estagio_motivacional"),
  suporteFamiliar: text("suporte_familiar"),
  suporteSocial: text("suporte_social"),
  problemasEquipe: text("problemas_equipe"),
  problemasPaciente: text("problemas_paciente"),
  consideracoes: text("consideracoes"),
  inicioEm: date("inicio_em").notNull(),
  fimEm: date("fim_em"),
  ...auditoria,
}, (t) => [index("plano_cuidados_cidadao").on(t.cidadaoId, t.inicioEm)]);

/** Acompanhamento em programa (SIGSS: puericultura). Um paciente só tem um acompanhamento aberto por programa. */
export const acompanhamentoPrograma = pgTable("acompanhamento_programa", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  programa: text("programa").notNull(), // PUERICULTURA
  inicioEm: date("inicio_em").notNull(),
  fimEm: date("fim_em"),
  ...auditoria,
}, (t) => [index("acomp_programa_cidadao").on(t.cidadaoId, t.programa), uniqueIndex("acomp_programa_aberto").on(t.cidadaoId, t.programa).where(sql`fim_em is null and excluido_em is null`)]);

/** Frota (SIGSS: tb_veiculo). A viagem leva pacientes (TFD, transporte sanitário) e guarda saída, retorno e quilometragem. */
export const veiculo = pgTable("veiculo", {
  id: uuid("id").primaryKey().defaultRandom(),
  placa: text("placa").notNull(),
  modelo: text("modelo").notNull(),
  ano: integer("ano"),
  lugares: integer("lugares"),
  terceirizado: boolean("terceirizado").notNull().default(false),
  ativo: boolean("ativo").notNull().default(true),
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [uniqueIndex("veiculo_placa").on(t.placa).where(sql`excluido_em is null`)]);

export const viagem = pgTable("viagem", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  veiculoId: uuid("veiculo_id").notNull().references(() => veiculo.id),
  motoristaId: uuid("motorista_id").references(() => usuario.id),
  localSaida: text("local_saida").notNull(),
  destino: text("destino").notNull(),
  dataSaida: date("data_saida").notNull(),
  horaSaida: text("hora_saida"),
  dataRetorno: date("data_retorno"),
  kmSaida: integer("km_saida"),
  kmRetorno: integer("km_retorno"),
  observacao: text("observacao"),
  ...auditoria,
}, (t) => [index("viagem_data").on(t.estabelecimentoId, t.dataSaida)]);

export const passageiroViagem = pgTable("passageiro_viagem", {
  id: uuid("id").primaryKey().defaultRandom(),
  viagemId: uuid("viagem_id").notNull().references(() => viagem.id),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  acompanhante: boolean("acompanhante").notNull().default(false),
}, (t) => [uniqueIndex("passageiro_viagem_unico").on(t.viagemId, t.cidadaoId), index("passageiro_viagem_viagem").on(t.viagemId)]);

/** Convênios e fontes pagadoras do SIGSS (SUS, SISREG, convênios municipais e particulares). */
export const convenio = pgTable("convenio", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  codigoAns: text("codigo_ans"),
  restrito: boolean("restrito").notNull().default(false),
  usoHospitalar: boolean("uso_hospitalar").notNull().default(false),
  ativo: boolean("ativo").notNull().default(true),
  ...auditoria,
}, (t) => [uniqueIndex("convenio_nome").on(sql`lower(${t.nome})`).where(sql`excluido_em is null`)]);

/** Fila de espera para internação (SIGSS: Fila de Internação): inclui o paciente, pode ficar em observação, vira internado ou é excluído da fila. */
export const filaInternacao = pgTable("fila_internacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  observacao: text("observacao"),
  emObservacao: boolean("em_observacao").notNull().default(false),
  situacao: text("situacao").notNull().default("AGUARDANDO"), // AGUARDANDO, INTERNADO, EXCLUIDO
  ...auditoria,
}, (t) => [index("fila_internacao_unidade").on(t.estabelecimentoId, t.situacao, t.criadoEm)]);

/** Chegada para acolhimento/triagem (SIGSS: Acolhimento/Agendamento de Triagem): a recepção registra o paciente na unidade e ele entra na fila da triagem. */
export const chegadaTriagem = pgTable("chegada_triagem", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  chegouEm: timestamp("chegou_em", { withTimezone: true }).defaultNow().notNull(),
  acompanhante: text("acompanhante"),
  faltante: boolean("faltante").notNull().default(false),
  saiuEm: timestamp("saiu_em", { withTimezone: true }),
  ...auditoria,
}, (t) => [index("chegada_triagem_unidade").on(t.estabelecimentoId, t.chegouEm)]);

/** Lista de Espera (SIGSS: Agendamento › Lista de Espera): encaminhamento (ENC), exame (EXA) ou procedimento de alta complexidade (APA) aguardando vaga. */
export const listaEspera = pgTable("lista_espera", {
  id: uuid("id").primaryKey().defaultRandom(),
  protocolo: integer("protocolo").generatedAlwaysAsIdentity(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  tipo: text("tipo").notNull().default("ENC"), // ENC encaminhamento, EXA exame, APA alta complexidade
  situacao: text("situacao").notNull().default("ESP"), // ESP aguardando, AGD agendado, FIN finalizado, EXC excluído
  gravidade: integer("gravidade").notNull().default(1), // 1 (menor) a 5 (maior); define a posição na lista
  cbo: text("cbo"), // especialidade (código CBO)
  cboNome: text("cbo_nome"),
  profissionalDestino: text("profissional_destino"),
  procedimento: text("procedimento"), // código SIGTAP ou nome do exame
  cid10: text("cid10"),
  dataProvavel: date("data_provavel"),
  motivoReferencia: text("motivo_referencia"),
  justificativa: text("justificativa"),
  sintomas: text("sintomas"),
  resultadosProvas: text("resultados_provas"),
  observacao: text("observacao"),
  motivoEncerramento: text("motivo_encerramento"), // finalização ou exclusão
  justificativaEncerramento: text("justificativa_encerramento"),
  encerradoEm: timestamp("encerrado_em", { withTimezone: true }),
  ...auditoria,
}, (t) => [index("lista_espera_fila").on(t.estabelecimentoId, t.situacao, t.cbo, t.gravidade, t.criadoEm)]);

/** Chamada de paciente da Consulta Integrada para o consultório/local de atendimento (SIGSS: botão Chamar). Alimenta o painel de chamada. */
export const chamadaAtendimento = pgTable("chamada_atendimento", {
  id: uuid("id").primaryKey().defaultRandom(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  chamadoPorId: uuid("chamado_por_id").notNull().references(() => usuario.id),
  local: text("local").notNull(),
  etapa: text("etapa").notNull().default("CONSULTA"), // CONSULTA (Consulta Integrada) ou TRIAGEM (Acolhimento/Triagem)
  chamadoEm: timestamp("chamado_em", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("chamada_atendimento_unidade").on(t.estabelecimentoId, t.chamadoEm)]);

/** Interação com o usuário do serviço (SIGSS: Interações): registro de contato sobre consulta, exame ou lista de espera, com protocolo. */
export const interacaoUsuario = pgTable("interacao_usuario", {
  id: uuid("id").primaryKey().defaultRandom(),
  protocolo: text("protocolo").notNull(),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  tipo: text("tipo").notNull(), // CONSULTA, EXAME, LISTA_ESPERA
  observacao: text("observacao").notNull(),
  listaEsperaId: uuid("lista_espera_id").references(() => listaEspera.id),
  ...auditoria,
}, (t) => [index("interacao_usuario_cidadao").on(t.cidadaoId, t.criadoEm), uniqueIndex("interacao_usuario_protocolo").on(t.protocolo)]);

/**
 * Unificação de cadastros (SIGSS: Unificação de Código / Reverter Unificação): os registros do cadastro duplicado (origem) passam ao cadastro destino.
 * `movidos` guarda, por tabela e coluna, os ids movidos, o que permite desfazer sem tocar no que o destino ganhou depois.
 */
export const unificacaoCidadao = pgTable("unificacao_cidadao", {
  id: uuid("id").primaryKey().defaultRandom(),
  destinoId: uuid("destino_id").notNull().references(() => cidadao.id),
  origemId: uuid("origem_id").notNull().references(() => cidadao.id),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  feitoPorId: uuid("feito_por_id").notNull().references(() => usuario.id),
  motivo: text("motivo").notNull(),
  documentosCopiados: jsonb("documentos_copiados").$type<{ cpf?: string; cns?: string }>().notNull().default({}),
  movidos: jsonb("movidos").$type<{ tabela: string; coluna: string; ids: string[] }[]>().notNull().default([]),
  totalMovidos: integer("total_movidos").notNull().default(0),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
  desfeitoEm: timestamp("desfeito_em", { withTimezone: true }),
  desfeitoPorId: uuid("desfeito_por_id").references(() => usuario.id),
}, (t) => [index("unificacao_destino").on(t.destinoId), index("unificacao_origem").on(t.origemId)]);

/**
 * Procedimento coletivo / atividade coletiva (SIGSS: Atendimento › Procedimentos › Coletivos): ação de grupo (educação em saúde, escovação supervisionada,
 * PSE, tabagismo...) com procedimento SIGTAP, profissional, quantidade e, quando há, os participantes nominais.
 */
export const atividadeColetiva = pgTable("atividade_coletiva", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
  profissionaisApoio: uuid("profissionais_apoio").array().notNull().default(sql`'{}'::uuid[]`),
  data: date("data").notNull(),
  competencia: text("competencia").notNull(), // AAAAMM da data
  procedimento: text("procedimento").notNull(), // SIGTAP, 10 dígitos
  cbo: text("cbo"),
  quantidade: integer("quantidade").notNull(), // participantes (ou itens), como no SIGSS
  faixaIdade: text("faixa_idade"),
  agravos: text("agravos").array().notNull().default(sql`'{}'::text[]`), // DST_AIDS, DIABETES, HIPERTENSAO, HANSENIASE, TUBERCULOSE
  publicoAlvo: integer("publico_alvo").array().notNull().default(sql`'{}'::integer[]`), // domínio e-SUS 1–17 (ficha de atividade coletiva)
  observacao: text("observacao"),
  pse: jsonb("pse").$type<{ inep?: string; setor?: "EDUCACAO" | "SAUDE"; turno?: number; horaInicio?: string; horaFim?: string; avaliacoesAlteradas?: number; marcadores: string[] }>(), // Saúde na Escola
  legadoChave: text("legado_chave"), // chave no SIGSS (importação idempotente)
  ...auditoria,
}, (t) => [index("atividade_coletiva_unidade").on(t.estabelecimentoId, t.data), uniqueIndex("atividade_coletiva_legado").on(t.legadoChave)]);

export const atividadeColetivaParticipante = pgTable("atividade_coletiva_participante", {
  id: uuid("id").primaryKey().defaultRandom(),
  atividadeId: uuid("atividade_id").notNull().references(() => atividadeColetiva.id),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  pesoKg: numeric("peso_kg", { precision: 6, scale: 2 }),
  alturaCm: numeric("altura_cm", { precision: 5, scale: 1 }),
  avaliacaoAlterada: boolean("avaliacao_alterada").notNull().default(false),
  cessouFumo: boolean("cessou_fumo").notNull().default(false),
  abandonouGrupo: boolean("abandonou_grupo").notNull().default(false),
  sessao: text("sessao"),
  ...auditoria,
}, (t) => [uniqueIndex("atividade_participante_unico").on(t.atividadeId, t.cidadaoId).where(sql`${t.excluidoEm} is null`), index("atividade_participante_cidadao").on(t.cidadaoId)]);

/**
 * Recepção de serviços (SIGSS "Recepção"/ATBA): filas de serviço da unidade (vacina, raio X, ultrassom, procedimentos, serviço social...)
 * e as solicitações dos pacientes nelas. `procedimentos` = SIGTAP que a fila atende (vazio = qualquer).
 */
export const recepcaoFila = pgTable("recepcao_fila", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  tipo: text("tipo").notNull(), // CONSULTA, PROCEDIMENTO, VACINA, GERAL
  nome: text("nome").notNull(),
  cor: text("cor"), // #rrggbb
  ativo: boolean("ativo").notNull().default(true),
  procedimentos: text("procedimentos").array().notNull().default(sql`'{}'::text[]`),
  ...auditoria,
}, (t) => [uniqueIndex("recepcao_fila_nome").on(t.estabelecimentoId, t.nome).where(sql`excluido_em is null`)]);

export const recepcaoSolicitacao = pgTable("recepcao_solicitacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  filaId: uuid("fila_id").notNull().references(() => recepcaoFila.id),
  cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
  registradoPorId: uuid("registrado_por_id").notNull().references(() => usuario.id),
  procedimento: text("procedimento"), // SIGTAP, opcional
  situacao: text("situacao").notNull().default("SOLICITADO"), // SOLICITADO, AGENDADO, AGUARDANDO, ATENDIDO, ENCERRADO
  observacao: text("observacao"),
  solicitadoEm: timestamp("solicitado_em", { withTimezone: true }).defaultNow().notNull(),
  agendamentoData: date("agendamento_data"),
  agendamentoHora: text("agendamento_hora"), // HH:MM
  chegadaEm: timestamp("chegada_em", { withTimezone: true }),
  chamadaEm: timestamp("chamada_em", { withTimezone: true }),
  chamadaLocal: text("chamada_local"),
  saidaEm: timestamp("saida_em", { withTimezone: true }),
  ...auditoria,
}, (t) => [index("recepcao_solicitacao_unidade").on(t.estabelecimentoId, t.situacao, t.solicitadoEm), index("recepcao_solicitacao_cidadao").on(t.cidadaoId)]);

export const recepcaoHistorico = pgTable("recepcao_historico", {
  id: uuid("id").primaryKey().defaultRandom(),
  solicitacaoId: uuid("solicitacao_id").notNull().references(() => recepcaoSolicitacao.id),
  descricao: text("descricao").notNull(), // SOLICITADO, AGENDADO, ALTERADO, CHEGADA_PACIENTE, CHEGADA_CANCELADA, REALIZADO, PACIENTE_EVADIDO, ENCERRADO, OBSERVACAO
  observacao: text("observacao"),
  usuarioId: uuid("usuario_id").notNull().references(() => usuario.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("recepcao_historico_solicitacao").on(t.solicitacaoId, t.criadoEm)]);

/** Cor de cada local de chamada ("Consultório 2", "Triagem 1"), mostrada ao lado do nome nos painéis (SIGSS: cor do local). O nome casa com o texto da chamada, sem diferenciar maiúsculas. */
export const localChamada = pgTable("local_chamada", {
  id: uuid("id").primaryKey().defaultRandom(),
  estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
  nome: text("nome").notNull(),
  cor: text("cor").notNull(),
  ...auditoria,
}, (t) => [uniqueIndex("local_chamada_nome").on(t.estabelecimentoId, sql`lower(${t.nome})`)]);

/** Presença ativa do profissional logado no CNES/consultório (SIGSS def_login_logout_sis + tb_atco_local_chamar). */
export const presencaProfissional = pgTable(
  "presenca_profissional",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    local: text("local"),
    entrouEm: timestamp("entrou_em", { withTimezone: true }).defaultNow().notNull(),
    ultimoAcessoEm: timestamp("ultimo_acesso_em", { withTimezone: true }).defaultNow().notNull(),
    saiuEm: timestamp("saiu_em", { withTimezone: true }),
  },
  (t) => [
    index("presenca_estab_ativa").on(t.estabelecimentoId, t.saiuEm, t.ultimoAcessoEm),
    index("presenca_usuario_ativa").on(t.usuarioId, t.saiuEm),
  ],
);

/** Grade semanal recorrente para geração automática de agenda (SIGSS tb_consultas_profi_sema). */
export const gradeSemanalAgenda = pgTable(
  "grade_semanal_agenda",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    diaSemana: integer("dia_semana").notNull(), // 0=Domingo .. 6=Sábado
    horaInicio: text("hora_inicio").notNull(),
    horaFim: text("hora_fim").notNull(),
    duracaoMin: integer("duracao_min").notNull().default(20),
    atividade: text("atividade").notNull().default("CONSULTA"),
    especializada: boolean("especializada").notNull().default(false),
    odonto: boolean("odonto").notNull().default(false),
    ativa: boolean("ativa").notNull().default(true),
    ...auditoria,
  },
  (t) => [index("grade_semanal_estab_prof").on(t.estabelecimentoId, t.profissionalId, t.diaSemana)],
);

/** Folha de orientações impressa entregue ao paciente na consulta (SIGSS tb_demais_orientacoes). */
export const orientacaoAtendimento = pgTable(
  "orientacao_atendimento",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    atendimentoId: uuid("atendimento_id").references(() => atendimento.id),
    texto: text("texto").notNull(),
    ...auditoria,
  },
  (t) => [index("orientacao_cidadao").on(t.cidadaoId, t.criadoEm)],
);

/** Evolução longitudinal de problemas/condições do paciente (SIGSS tb_problema_evolucao). */
export const problemaEvolucao = pgTable(
  "problema_evolucao",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    problemaId: uuid("problema_id").notNull().references(() => problema.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    texto: text("texto").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("problema_evolucao_prob").on(t.problemaId, t.criadoEm)],
);

/** Anamnese odontológica estruturada (SIGSS tb_odonto_anamnese). */
export const odontoAnamnese = pgTable(
  "odonto_anamnese",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cidadaoId: uuid("cidadao_id").notNull().references(() => cidadao.id),
    profissionalId: uuid("profissional_id").notNull().references(() => usuario.id),
    estabelecimentoId: uuid("estabelecimento_id").notNull().references(() => estabelecimento.id),
    queixaPrincipal: text("queixa_principal"),
    historiaDoenca: text("historia_doenca"),
    alergias: text("alergias"),
    usoMedicamentos: text("uso_medicamentos"),
    sangramentoGengival: boolean("sangramento_gengival").notNull().default(false),
    sensibilidade: boolean("sensibilidade").notNull().default(false),
    habitos: text("habitos"),
    observacao: text("observacao"),
    ...auditoria,
  },
  (t) => [index("odonto_anamnese_cidadao").on(t.cidadaoId, t.criadoEm)],
);

/** Fotos registradas em visitas de Vigilância Sanitária (SIGSS tb_visa_visita_agente_img). */
export const visaVisitaFoto = pgTable(
  "visa_visita_foto",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitaId: uuid("visita_id").notNull().references(() => visaVisita.id),
    enviadoPorId: uuid("enviado_por_id").notNull().references(() => usuario.id),
    nome: text("nome").notNull(),
    descricao: text("descricao"),
    extensao: text("extensao").notNull(),
    tamanho: integer("tamanho").notNull(),
    sha256: text("sha256").notNull(),
    caminho: text("caminho").notNull(),
    criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
    excluidoEm: timestamp("excluido_em", { withTimezone: true }),
  },
  (t) => [index("visa_visita_foto_visita").on(t.visitaId, t.criadoEm)],
);
