# Triagem de uso das telas do SIGSS (lista de trabalho)

Gerada em 12/12/2026 por `scripts/legado/triagem-uso-telas.py` (somente leitura no banco antigo). Para cada item de menu marcado `lacuna (avaliar uso)` em `paridade-sigss.md` (471 com JSP identificável), liga a tela às tabelas pelo prefixo dos campos do JSP/JS (`lies.liesObs` ↔ `tb_lista_espera.lies_*`) e conta as linhas reais. Tabelas genéricas que aparecem em 8 telas ou mais (paciente, unidade etc.) foram ignoradas.

**Limites:** é uma heurística, não prova de uso nem de ausência. O quadro `paridade-sigss.md` está desatualizado: várias telas marcadas lacuna já foram construídas (agenda, Recepção, estoque, odontologia, pré-natal...). O banco não tem log de acesso por tela (`def_log_acesso_objetos_sistema` tem 0 linhas). Cada linha abaixo precisa de conferência contra as rotas novas antes de ser tratada como função faltante.

- Com dados em tabela própria: **170** (conferir contra o sistema novo)
- Só tabelas próprias vazias (provável sem uso): **55**
- Sem tabela própria identificada (telas de consulta, relatórios, configuração): **246**

## Com dados em tabela própria (maior volume primeiro)

| Linhas | Tabela | Tela |
|---:|---|---|
| 2285758 | tb_config_agenda_profi | Atendimento › Agendamentos › Consulta |
| 2285758 | tb_config_agenda_profi | Atendimento › Agendamentos › Transferência de Agenda |
| 2285758 | tb_config_agenda_profi | Cadastros › Convênio › Gerar Cotas Automatizada |
| 1576545 | tb_hipotese_diagnostica | Atendimento › Prestador › Lista Presença › Consulta |
| 853014 | tb_itens_exames | Atendimento › Agendamentos › Exame Requisitado |
| 853014 | tb_itens_exames | Atendimento › Agendamentos › Exame |
| 853014 | tb_itens_exames | Atendimento › Agendamentos › Exame Requisitado |
| 798711 | tb_atba_historico | Atendimento › Recepção › Recepção |
| 798711 | tb_atba_historico | Atendimento › Recepção › Recepcão SIGRAH |
| 249173 | tb_registro_visita_domiciliar | Atendimento › Tele Orientação › Tele Orientação Procedimento |
| 240920 | tb_atv_acs_detalhe | Cadastros › E-SUS › Marcadores de Consumo Alimentar |
| 235002 | tb_procedimentos_odontologicos | Atendimento › Odontologia › Ficha de Atendimento Odontólogico Individual |
| 235002 | tb_procedimentos_odontologicos | Cadastros › E-SUS › Ficha de Atendimento Odontólogico Individual |
| 227105 | tb_exames_agendamento | Atendimento › Agendamentos › Transferência de Exames |
| 211686 | tb_lote_produtos_historico | Cadastros › Estoque › Lote |
| 111519 | tb_pni_lancamento_individual | Atendimento › SIPNI › Mapeamento Imuno |
| 111519 | tb_pni_lancamento_individual | Atendimento › SIPNI › Exportador SIPNI |
| 90658 | tb_laudo_exam | Cadastros › Laboratório › Cad. Laudo Padrão |
| 51823 | tb_lote_produtos | Atendimento › Movimentação Estoque › Balanço de estoque |
| 51823 | tb_lote_produtos | Atendimento › Movimentação Estoque › Zerar Estoque |
| 51823 | tb_lote_produtos | Cadastros › Estoque › Endereço de Estoque x Produto |
| 49482 | tb_estoque_entrada | Cadastros › Estoque › Estoque |
| 39087 | tb_atco_local_chamar | Atendimento › Agendamentos › Consulta Integrada |
| 30490 | tb_domicilios_enti_fisicas | Cadastros › Imóveis e Domicílios › Controle Familiar |
| 30490 | tb_domicilios_enti_fisicas | Cadastros › Imóveis e Domicílios › Controle Membros Familiares |
| 23603 | tb_prna_agco | Atendimento › Pré-Natal › Cadastro de Gestação |
| 23603 | tb_prna_agco | SISPRENATAL |
| 14256 | tb_cid | Cadastros › Configuração de Protocolos e Pré-requisitos |
| 14256 | tb_cid | Cadastros › Cadastros Básicos › Cadastro de Questionários Dinâmicos |
| 14256 | tb_cid | Cadastros › CID - Cadastro Internacional de Doenças › Protocolo de Conduta CID |
| 14256 | tb_cid_conf | Cadastros › CID - Cadastro Internacional de Doenças › Cadastro CID |
| 9761 | tb_hosp_internacao | Atendimento › Hospitalar › Transf. Prof. Resp. |
| 9761 | tb_hosp_internacao | Atendimento › Hospitalar › Internação Hospitalar |
| 9761 | tb_hosp_internacao | Atendimento › Hospitalar › Alta de Internação |
| 9761 | tb_hosp_internacao | Atendimento › Hospitalar › Transf. Entre Leitos |
| 8348 | tb_imoveis | Atendimento › ACS › Cadastro de Ocorrências |
| 8348 | tb_imoveis | Cadastros › CNES › Ajuste Imóvel |
| 7948 | tb_visa_visita_agente_item | Atendimento › Vigilância em Saúde › Vigilância Sanitária › Atendimento - Visita de Agentes |
| 6568 | tb_isen_info_prontuario | Atendimento › Visualizador Unico › Personal Health |
| 5804 | tb_detalhes_produtos | Cadastros › Estoque › Produtos / Materiais |
| 3852 | tb_lista_espera | Atendimento › Serviço Social › Lista de Espera |
| 3852 | tb_lista_espera | Atendimento › Agendamentos › Lista de Espera |
| 3852 | tb_lista_espera | Cadastros › Lista de Espera › Transf. de Uni. Solic. da Lista de Espera |
| 3509 | tb_cotas_convenios | Cadastros › Convênio › Cad. Convênio |
| 2064 | tb_fluxo_classifica_risco | Cadastros › Cadastros Básicos › Perguntas |
| 1869 | tb_pni_lote_produto | Cadastros › SIPNI › Cadastro de Lote |
| 1199 | tb_pni_regra_vacinal | Cadastros › SIPNI › Cadastro de Imuno |
| 1173 | tb_visa_contribuinte | Atendimento › Vigilância em Saúde › Vigilância Sanitária › Emissão de Licenças |
| 1173 | tb_visa_contribuinte | Atendimento › Vigilância em Saúde › Vigilância Sanitária › Emissão de Licenças |
| 1173 | tb_visa_contribuinte | Atendimento › Vigilância em Saúde › Vigilância Sanitária › Renovação de Licenças |
| 1173 | tb_visa_contribuinte | Cadastros › Vigilância em Saúde › Vigilância Sanitária › Cad. Estabelecimento Visa (Contribuinte) |
| 870 | tb_lab_exames | Cadastros › Laboratório › Base para Exames |
| 855 | tb_item_movimento | Atendimento › Movimentação Estoque › Confirmação de recebimento |
| 825 | tb_origem_regra_vacinal_sipni | Atendimento › SIPNI › Movimento de Imunobiológico |
| 810 | tb_posologias_medicamentos | Cadastros › Estoque › Cadastro de Posologia |
| 726 | tb_ciap | Cadastros › Cadastros Básicos › CIAP - Classificacao Internacional de Atencao Primaria |
| 726 | tb_ciap | Cadastros › Cadastros Básicos › CIAP - Classificacao Internacional de Atencao Primaria › Cadastro de CIAP |
| 726 | tb_ciap | Cadastros › E-SUS › Cuidados Compartilhados |
| 711 | tb_fabricante_marcas | Cadastros › Estoque › Fabricante |
| 711 | tb_fabricante_marcas | Cadastros › Estoque › Medicamento RENAME |
| 711 | tb_fabricante_marcas | Cadastros › Estoque › Etiquetas de identificação |
| 614 | tb_prsa_unsa | Cadastros › Profissional › Profissionais |
| 598 | tb_protocolo_horus | Sistema › Hórus BNDAF › Exportador Hórus BNDAF |
| 562 | tb_escn_conf_exa | Sistema › Configurações do Sistema › Conf. Solicitação Exame |
| 542 | tb_prci_conf_cbo | Cadastros › Procedimento › Procedimento Configuração |
| 419 | tb_planos_saude | Cadastros › Plano de Saúde |
| 405 | tb_etnia | Cadastros › Cadastros Básicos › Cadastro de Etnia |
| 355 | tb_unif_habilitacao | Cadastros › CNES › Habilitação CNES/SIGTAP |
| 253 | tb_competencias_sus | Relatórios › Faturamento SUS |
| 253 | tb_competencias_sus | Cadastros › Cadastros Básicos › Competências SUS |
| 242 | tb_equipes_membros | Cadastros › CNES › Equipe |
| 200 | tb_pni_faixa_etaria | Cadastros › SIPNI › Cadastro de Faixa Etária |
| 185 | tb_pni_motivo_indicacao | Cadastros › SIPNI › Cad. Motivo de Indicação |
| 156 | tb_concentracao | Cadastros › Cadastros Básicos › Cadastro de Concentração |
| 155 | tb_escn_conf_enc | Sistema › Configurações do Sistema › Conf. Enc. Especialidade |
| 155 | tb_especialidades_cnes | Cadastros › Profissional › Especialidade CNES |
| 144 | tb_info_sigi | Atendimento › Serviço Social › Atendimento Social |
| 144 | tb_info_sigi | Atendimento › Serviço Social › Atendimento Social |
| 104 | tb_quilombola_comunidade | Cadastros › Cadastros Básicos › Cadastro de Comunidade Quilombola |
| 72 | tb_lab_material | Cadastros › Laboratório › Materiais de Coleta |
| 62 | tb_pni_produtor | Cadastros › SIPNI › Cadastro de Fabricante |
| 52 | tb_protcol_manchester | Relatórios › Acolhimento/Triagem |
| 32 | tb_grupos_produtos | Atendimento › Movimentação Estoque › Inventário › Abertura |
| 32 | tb_grupos_produtos | Atendimento › Movimentação Estoque › Inventário › Digitação dos produtos |
| 32 | tb_grupos_produtos | Cadastros › Estoque › Classe de Produto |
| 32 | tb_grupos_produtos | Cadastros › Estoque › Subclasse de Produto |
| 32 | tb_grupos_produtos | Cadastros › Estoque › Endereço de Estoque |
| 29 | tb_micro_area_psf | Relatórios › PMAQ |
| 29 | tb_micro_area_psf | Relatórios › Relatório de Interações com Usuários do Serviço |
| 29 | tb_micro_area_psf | Cadastros › CNES › Micro-Área |
| 28 | tb_atba_fila | Relatórios › Fila/Recepção |
| 28 | tb_orgao_de_classe_cnes | Cadastros › Profissional › Órgão de Classe |
| 28 | tb_orgao_de_classe_cnes | Cadastros › Profissional › Tipo de Profissional |
| 27 | tb_tipo_utilizacao_cia | Cadastros › Procedimento › Procedimento |
| 27 | tb_visa_motivo_aten | Cadastros › Vigilância em Saúde › Vigilância Sanitária › Motivo de Atendimento |
| 27 | tb_visa_motivo_aten | Cadastros › Lista de Espera › Motivo de Atendimento |
| 26 | tb_servicos_cnes | Cadastros › Cadastros Básicos › Serviços Ofertados |
| 26 | tb_nacionalidades | Cadastros › Cadastros Básicos › Endereçamento › Cadastro de Nacionalidade |
| 26 | tb_apresentacao_produto | Cadastros › Estoque › Apresentação / Unidade |
| 23 | tb_planos_diagnosticos | Cadastros › Plano Diagnóstico |
| 22 | tb_hosp_via_administracao | Cadastros › Estoque › Via de Administração |
| 20 | tb_faixa_etaria | Atendimento › SIPNI › Faixa Etária |
| 20 | tb_faixa_etaria | Atendimento › SIPNI › Grupo de Faixa Etária |
| 20 | tb_organizacao_familiar | Cadastros › Cadastros Básicos › Cadastro de Grau de Parentesco |
| 19 | tb_sisvan | Atendimento › SISVAN |
| 19 | tb_tp_atendimento_social | Cadastros › Serviço Social › Tipo de Atendimento Social |
| 18 | tb_tipo_entrada_estoque | Cadastros › Estoque › Tipo de Entrada de Estoque |
| 18 | tb_tipo_acerto_estoque | Cadastros › Estoque › Tipo de Acerto de Estoque |
| 17 | tb_lancamentos_tipo | Atendimento › Financeiro › Créditos e Débitos |
| 17 | tb_lancamentos_tipo | Atendimento › Financeiro › Tipos de Lançamento |
| 17 | tb_motivo_cancelamento | Cadastros › Cadastros Básicos › Motivo Cancelamento |
| 16 | tb_prod_psicot_categoria | Relatórios › Med. Controlado |
| 16 | tb_equipe_tp_grupo | Cadastros › CNES › Grupo de Tipo Equipe CNES |
| 16 | tb_tipo_saida_estoque | Cadastros › Estoque › Tipo de Saída/Transferência de Estoque |
| 15 | tb_religiao | Cadastros › Cadastros Básicos › Cadastro de Religião |
| 15 | tb_local_atendimento | Cadastros › E-SUS › Ficha de Atendimento Individual |
| 15 | tb_lab_bancada | Cadastros › Laboratório › Bancada (Setores) |
| 14 | tb_equipe | Relatórios › RAAS |
| 13 | tb_veiculo | Atendimento › Veiculos › Agendamento de Viagem |
| 13 | tb_veiculo | Cadastros › Veículo › Abastecimento |
| 13 | tb_veiculo | Cadastros › Veículo › Manutenção |
| 13 | tb_veiculo_tipo | Cadastros › Veículo › Tipo de Veiculos |
| 11 | tb_ficha_atendi_domi | Cadastros › E-SUS › Atendimento Domiciliar |
| 11 | tb_tipo_agendamento_viagem | Cadastros › Veículo › Cad. Tipo Agenda. Viagem |
| 10 | tb_motivo_interrupcao | Atendimento › Pré-Natal › Interrupção de Gestação |
| 10 | tb_convenios | Relatórios › Financeiro |
| 10 | tb_convenios | Relatórios › Gestão |
| 10 | tb_convenios | Relatórios › Faturamento |
| 10 | tb_fabricante_veiculos | Cadastros › Veículo › Fabricante |
| 9 | tb_ppdc_cid | Atendimento › P.P.D.C › Cadastro P.P.D.C |
| 8 | tb_passageiro_viagem | Relatórios › Viagem |
| 8 | tb_lcoc_sinan | Cadastros › Cadastros Básicos › Local de Ocorrência |
| 7 | tb_tipo_receita | Cadastros › Estoque › Tipo de Receituário |
| 6 | tb_conf_regra | Sistema › Configurações do Sistema › Conf. Enc. Hospitalar |
| 6 | tb_conf_regra | Sistema › Configurações do Sistema › Configuração de Gravidade/Prioridade |
| 6 | tb_info_sigi_grupo_usis | Sistema › Grupo Acesso Inf. Sigilosa |
| 6 | tb_tipo_comsus | Cadastros › Convênio › Subtipo QUALICIS |
| 6 | tb_unif_carater_atendimento | Cadastros › Cadastros Básicos › Carater de Atendimento |
| 6 | tb_tipo_bloqueio | Cadastros › Cadastros Básicos › Motivo de Bloqueio |
| 5 | tb_geat_tipo_atendimento | Cadastros › Público › Guichê |
| 5 | tb_geat_tipo_atendimento | Cadastros › Público › Tipo de Atendimento |
| 5 | tb_deficiencia | Cadastros › Cadastros Básicos › Cadastro de Deficiência |
| 5 | tb_vinculo_empregaticio | Cadastros › Cadastros Básicos › Cadastro de Vinculo Empregaticio |
| 4 | tb_interacao_usuario | Atendimento › Interação com Usuário do Serviço |
| 4 | tb_tipo_acesso_domicilio | Cadastros › Imóveis e Domicílios › Tipo de Acesso ao Domicílio |
| 4 | tb_tipo_telefone | Cadastros › Cadastros Básicos › Tipo de Telefone |
| 4 | tb_tipo_renda | Cadastros › Cadastros Básicos › Tipo de Renda |
| 4 | tb_ordem_judicial | Cadastros › Cadastros Básicos › Ordem Judicial |
| 4 | tb_estoque_origem_recursos | Cadastros › Estoque › Fonte do Recurso |
| 4 | tb_combustivel | Cadastros › Veículo › Tipo de Combustível |
| 3 | tb_atividades_curso | Atendimento › Atividades › Cadastro de Turmas |
| 3 | tb_tipo_interacao | Cadastros › Cadastros Básicos › Cadastro de Tipo de Interação |
| 2 | tb_sigacs_importado | Relatórios › Importação de Visitas |
| 1 | tb_conf_ext_agco | Sistema › Configurações do Sistema › Conf. Agendamento Externo |
| 1 | tb_conf_ext_agco | Sistema › Configurações do Sistema › Conf. Agendamento Externo Padrões |
| 1 | tb_ouvidoria | Atendimento › Ouvidoria › Solicitação |
| 1 | tb_ouvidoria | Atendimento › Ouvidoria › Ouvidor |
| 1 | tb_lancamento_tipo_servico | Atendimento › Financeiro › Tipos de Serviço |
| 1 | tb_lancamento_tipo_servico | Atendimento › Financeiro › Outros Serviços |
| 1 | tb_ouvidoria | Atendimento › Ouvidoria › Ouvidor |
| 1 | tb_ouvidoria | Atendimento › Ouvidoria › Solicitação |
| 1 | tb_convenios_cnes | Cadastros › CNES › Convenio CNES |
| 1 | tb_beneficios | Cadastros › Serviço Social › Cadastro de Benefício |
| 1 | tb_beneficios_tipo | Cadastros › Serviço Social › Modalidade de Benefício |
| 1 | tb_correspondencia_msg | Cadastros › Correspondência › Mensagens para Correspondência |
| 1 | tb_mantenedoras_cnes | Cadastros › Cadastros Básicos › Mantenedora |
| 1 | tb_beneficios | Cadastros › Cadastros Básicos › Cadastro de Benefício |
| 1 | tb_prod_limo | Cadastros › Estoque › Cota de Produtos / Materiais |
| 1 | tb_grupo_unidade_regulacao | Cadastros › Lista de Espera › Grupo Unidade Regulação |
| 1 | tb_viagem_km_estimado | Cadastros › Veículo › Km Estimado |

## Só tabelas próprias vazias

| Tela | Tabelas |
|---|---|
| Sistema › Configurações do Sistema › Conf. Intervalo Consulta | tb_conf_intervalo_consulta |
| Sistema › Cadastro de Arquivo com Agenda de Profissionais | tb_arquivo_agendas |
| Atendimento › Serviço Social › Controle de Benefício | tb_beneficios_atendimento, tb_quest_inf_individual_novo |
| Atendimento › Serviço Social › Agendamento Social | tb_agendamento_social |
| Atendimento › Serviço Social › Atividade Coletiva Social | tb_atividade_coletiva_social |
| Atendimento › Financeiro › Competências do Faturamento | tb_competencia, tb_lancamentos |
| Atendimento › Atividades › Inclusão de Usuário na Turma | tb_usu_turma, tb_turma_ofic_cursos |
| Atendimento › RAAS › Atendimento | tb_raas_atendimento, tb_raas_prci |
| Atendimento › Siscan › Unidade › Exames | tb_siscan_exame_mamografia, tb_siscan_laudo_histomama, tb_siscan_laudo_mamografia, tb_siscan_exame_histomama |
| Atendimento › Siscan › Unidade › Diagnósticos | tb_siscan_diagnostico |
| Atendimento › Siscan › Prestador › Laudos | tb_siscan_laudo_histomama, tb_siscan_laudo_mamografia, tb_siscan_laudo_histocolo, tb_siscan_laudo_citocolo |
| Atendimento › Siscan › Prestador › Tratamentos | tb_siscan_tratamento |
| Atendimento › TFD › Laudo TFD | tb_tfd_trecho_viagem, tb_tfd_tratamento, tb_tfd_diagnostico |
| Atendimento › TFD › Controle TFD | tb_tfd_tratamento, tb_tfd_diagnostico, tb_tfd_trecho_viagem |
| Atendimento › Vigilância em Saúde › Vigilância Epidemiológica › Declaração de Nascido Vivo | tb_dec_nascido_vivo |
| Atendimento › Tele Orientação › Monitoramento | tb_tele_ori_monitoramento |
| Relatórios › SIAB | tb_raas_atendimento |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Região Sanitária | tb_visa_regiao_sanitaria |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Tipo de Estabelecimento | tb_tipo_estabelecimento |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Animal | tb_vias_animal, tb_animal_vacina, tb_vian_isen, tb_vias_raca |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Espécie | tb_vias_especie |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Raças | tb_vias_raca, tb_vias_especie |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Vacinas | tb_vias_vacina |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Pelagens | tb_vias_pelagem |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Porte do Animal | tb_vias_porte_animal |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Adoção Animal | tb_vian_isen, tb_vias_animal |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Reg. Proc. Animal | tb_vias_proc_realizado, tb_vias_animal, tb_vias_procedimento |
| Cadastros › Vigilância em Saúde › Tipo de Notificacao de Receita | tb_notifica_tipo |
| Cadastros › Vigilância em Saúde › Requisição de Notificação de Receita | tb_notifica_tipo |
| Cadastros › Cadastro de Feriados e Recessos | tb_feriados |
| Cadastros › CNES › Equipe Equivalente | tb_equi_equivalente, tb_eqeq_prsa |
| Cadastros › Prestadores e Contratos | tb_contratos, tb_contratos_termos, tb_cont_prsa_agco, tb_cont_prci_exam |
| Cadastros › Profissional › Escala | tb_escala, tb_horario |
| Cadastros › Cadastros Básicos › Unidade de Medida | tb_unidade_medida |
| Cadastros › Cadastros Básicos › Dietas | tb_dieta |
| Cadastros › Cadastros Básicos › Região | tb_regiao, tb_visa_regiao_sanitaria |
| Cadastros › Cadastros Básicos › Acondicionamento | tb_acondicionamento |
| Cadastros › Cadastros Básicos › Unidade Organizacional | tb_unidade_organizacional |
| Cadastros › Cadastros Básicos › Instalação Física | tb_instalacao_fisica |
| Cadastros › Cadastros Básicos › Serviço Especializado | tb_servico_especializado |
| Cadastros › Cadastros Básicos › Tipo de Saída | tb_tipo_saida_encaminhamento |
| Cadastros › Cadastros Básicos › Distância entre Unidades | tb_km_estimada_limo |
| Cadastros › Cadastros Básicos › Org. Assist. Estru. | tb_org_assist_estru, tb_centro_custo |
| Cadastros › Cadastros Básicos › Endereçamento › Cadastro de Estado | tb_estoque_cadastro |
| Cadastros › Cadastros Básicos › Orgão Emissor Aih | tb_aih_orgao_emissor |
| Cadastros › Cadastros Básicos › Cadastro de Estado Civil | tb_estoque_cadastro |
| Cadastros › Cadastros Básicos › Cadastro de Estratificação de Risco | tb_estratificacao_risco |
| Cadastros › Cadastros Básicos › Grupo Usuario Correio Int. | tb_grupo_correio_int, tb_grupo_correio_int_usu |
| Cadastros › Estoque › Produtos Perfil | tb_produtos_perfil |
| Cadastros › Estoque › Centro de Custo | tb_centro_custo |
| Cadastros › Estoque › Mot. Não Entrega Medicamento | tb_mere_motivo_nao_entrega |
| Cadastros › Estoque › Arquivo Remune e Rename | tb_arquivo_rename |
| Cadastros › E-SUS › Ficha de Avaliação de Elegibilidade | tb_ficha_aval_elegi |
| Cadastros › Laboratório › Meios de Coleta | tb_lab_recipiente |
| Cadastros › Cota Geral | tb_cota_geral |

## Sem tabela própria identificada

| Tela | JSP |
|---|---|
| Sistema › Programa(s) / Protocolo(s) | recepcaoAtendimentoPrestarInfo.jsp (JSP não está no backup) |
| Sistema › Sisprenatal Exportador | exportadorSisprenatal.jsp |
| Sistema › Transferência de Permissão | transferenciaPontoAcesso.jsp |
| Sistema › SAMU | samuIndex.jsp (JSP não está no backup) |
| Sistema › Histórico Registro | historicoRegistro.jsp (JSP não está no backup) |
| Sistema › Brasindice Importador | brasindiceImportador.jsp (JSP não está no backup) |
| Sistema › E-SUS › E-SUS Exportador (CDS/RAS) | esusNovoExp20.jsp |
| Sistema › E-SUS › Importar Cadastro Domiciliar | esusImportaCadDomicilio.jsp |
| Sistema › Importador SIPNI | pniImportador.jsp |
| Sistema › Auditoria de Usuários do Serviço | auditoria.jsp (JSP não está no backup) |
| Sistema › Cadastro de Configuração de Email | configuracaoEmail.jsp |
| Sistema › Configurações do Sistema › Configurações | configuracaoSistema.jsp |
| Sistema › Configurações do Sistema › Webservice | configuracaoWebservice.jsp |
| Sistema › Hórus BNDAF › Consultar Dados Hórus BNDAF | consultarDadosHorusBNDAF.jsp |
| Sistema › Configuração de Relatórios | relatorio.jsp |
| Atendimento › Serviço Social › Parecer Social | parecerSocial.jsp (JSP não está no backup) |
| Atendimento › Serviço Social › Atividades Socio-Educativas › Cadastro de Atividades | oficinasCursos.jsp (JSP não está no backup) |
| Atendimento › Serviço Social › Importador Questionário Sócio-Econômico | importaCadEcoIndividual.jsp (JSP não está no backup) |
| Atendimento › ACS › Análise Rotas | analiseRotas.jsp |
| Atendimento › ACS › Mapa de Atendimento | mapaAtendimentoDomi.jsp |
| Atendimento › ACS › Mapa de Visitas | mapaVisitas.jsp |
| Atendimento › Serviços › Entrada de Serviços | servicosEntrada.jsp (JSP não está no backup) |
| Atendimento › Recepção › Agendamento | recepcaoAgendamento.jsp (JSP não está no backup) |
| Atendimento › Recepção › Atendimento | recepcaoAtendimento.jsp (JSP não está no backup) |
| Atendimento › Recepção › Programa(s) / Protocolo(s) | recepcaoAtendimentoPrestarInfo.jsp (JSP não está no backup) |
| Atendimento › APAC › Cadastro de APAC | producaoAPAC.jsp (JSP não está no backup) |
| Atendimento › APAC › Emissão APAC | emissaoAPAC.jsp (JSP não está no backup) |
| Atendimento › SOS › Chamado | sosChamado.jsp (JSP não está no backup) |
| Atendimento › SOS › Supervisor | sosSupervisor.jsp (JSP não está no backup) |
| Atendimento › SOS › Departamento | sosDepartamento.jsp (JSP não está no backup) |
| Atendimento › Atividades › Controle de Presenças | controlePresencaTurma.jsp (JSP não está no backup) |
| Atendimento › Siscan › Exportador Siscan | exportadorSiscan.jsp |
| Atendimento › Agendamentos › Imagem Exame | conversorDicom.jsp (JSP não está no backup) |
| Atendimento › Agendamentos › Consulta Rápida | consultaRapida.jsp |
| Atendimento › Agendamentos › Consulta Requisitada | agendamentoConsultaReq.jsp |
| Atendimento › Agendamentos › Recepção | resumoCompromisso.jsp |
| Atendimento › Agendamentos › Solicitação de Consulta (Totem) | solicitacaoConsultaTotem.jsp |
| Atendimento › Agendamentos › Configuração Totem Solicitação | totem-usuario.jsp |
| Atendimento › Agendamentos › Painel de Confirmação de Presença | painelConfirmacaoPresenca.jsp |
| Atendimento › Agendamentos › Resumo de Compromissos | resumoCompromisso.jsp |
| Atendimento › Agendamentos › Agendamento em Grupo | agendamentoGrupo.jsp (JSP não está no backup) |
| Atendimento › Agendamentos › Calendário de Agendamento | calendarioAgendamento.jsp (JSP não está no backup) |
| Atendimento › Agendamentos › Puericultura | acompanhamentoPuericultura.jsp (JSP não está no backup) |
| Atendimento › Movimentação Estoque › Confirmação de Entrada | estoqueEntradaConfirmacao.jsp (JSP não está no backup) |
| Atendimento › Movimentação Estoque › Saída Estoque (Transf.) | estoqueSaidaTransferencia.jsp (JSP não está no backup) |
| Atendimento › Procedimentos › Aplicação Medicamentos | aplicacaoMedicamento.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Despesas Internação | hospitalarInternacaoDespesas.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Evolução Enfermagem | hospitalarEvolucaoEnfermagem.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › A.I.H. Faturamento | hospitalarAIHFaturamento.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Recepção Convênio | hospitalarRecepcaoConvenio.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Atendimento Ambulatorial | hospitalarAtendimentoAmbulatorial.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Despesas Hospitalares | hospitalarDespesas.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Atendimento Médico | hospitalarAtendimentoAgenda.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Cadastro de A.I.H. | hospitalarAIH.jsp (JSP não está no backup) |
| Atendimento › Hospitalar › Emissão de A.I.H. | hospitalarEmissaoAIH.jsp (JSP não está no backup) |
| Atendimento › Vigilância em Saúde › Vigilância Sanitária › Multa e Infrações | vigilanciaSanitariaAplicacaoMulta.jsp (JSP não está no backup) |
| Atendimento › Vigilância em Saúde › Vigilância Ambiental › Zoonozes e Animais | vigilanciaAmbientalZoonoze.jsp (JSP não está no backup) |
| Atendimento › Vigilância em Saúde › Vigilância Epidemiológica › Aplicação de Vacina | vigilanciaEpidemioAplicacaoVacina.jsp (JSP não está no backup) |
| Atendimento › Vigilância em Saúde › Vigilância Epidemiológica › Declaração de Óbito | vigilanciaEpidemioDeclaracaoObito.jsp (JSP não está no backup) |
| Atendimento › Vigilância em Saúde › Vigilância Epidemiológica › Not. Doenças (SINAN) | vigilanciaEpidemioSinan.jsp (JSP não está no backup) |
| Atendimento › Laboratório › Coleta de Material | laboratorioColetaMaterial.jsp |
| Atendimento › Laboratório › Resultados de Exames Restrito | atendimentoImpressaoResultado.jsp (JSP não está no backup) |
| Atendimento › Laboratório › Emissão / Entrega de Resultado | labVisualizarImprimirLaudos.jsp (JSP não está no backup) |
| Atendimento › Faturamento › Autenticação | listaCodeBar.jsp (JSP não está no backup) |
| Atendimento › Plano Terapêutico Individual | planoTerapeutico.jsp (JSP não está no backup) |
| Relatórios › Social | relatorioSocial.jsp |
| Relatórios › Sisvan | relatorioServicoSocial.jsp (JSP não está no backup) |
| Relatórios › Ouvidoria | relatorioOuvidoria.jsp |
| Relatórios › Odontológico | relatorioOdonto.jsp (JSP não está no backup) |
| Relatórios › Relatório Pré-Natal | relatorioSisprenatal.jsp |
| Relatórios › Vigilância › Vigilância Sanitária | relatorioVigilanciaSanitaria.jsp |
| Relatórios › P.P.D.C. | relatorioPPDC.jsp |
| Relatórios › Ordem de Serviço | relatorioOrdemServico.jsp (JSP não está no backup) |
| Relatórios › Cadastrais | relatorioCadastrais.jsp |
| Relatórios › Serviços | relatorioServicos.jsp (JSP não está no backup) |
| Relatórios › Extrato de Custo | relatorioExtratoCusto.jsp |
| Relatórios › Oficinas e Cursos | relatorioOficinasCursos.jsp (JSP não está no backup) |
| Relatórios › Recepção | relatorioRecepcao.jsp (JSP não está no backup) |
| Relatórios › Contratos | relatorioContratos.jsp (JSP não está no backup) |
| Relatórios › Associados | relatorioAssociados.jsp (JSP não está no backup) |
| Relatórios › P.P.D.C | relatorioPPDC.jsp |
| Relatórios › SISVAN | relatorioServicoSocial.jsp (JSP não está no backup) |
| Relatórios › Atividades das ACS | relatorioACS.jsp |
| Relatórios › Sócio Econômico Domiciliar | relatorioSocioEcoDomiciliar.jsp (JSP não está no backup) |
| Relatórios › Sócio Econômico Individual | relatorioSocioEcoIndividual.jsp (JSP não está no backup) |
| Relatórios › Consultas | relatorioConsulta.jsp |
| Relatórios › APAC | relatorioAPAC.jsp (JSP não está no backup) |
| Relatórios › SOS | relatorioSos.jsp (JSP não está no backup) |
| Relatórios › SIPNI | relatorioVacinaSIPNI.jsp |
| Relatórios › Planejamento Famíliar | relatorioPlanejamentoFamiliar.jsp (JSP não está no backup) |
| Relatórios › PMAQ | relatorioPmaq.jsp (JSP não está no backup) |
| Relatórios › Siscan | relatorioSiscan.jsp |
| Relatórios › Correspondência | relatorioCorrespondencia.jsp |
| Relatórios › Vigilância em Saúde › Vigilância Ambiental | relatorioVigilanciaAmbiental.jsp |
| Relatórios › Vigilância em Saúde › SINAN | relatorioVigilanciaEpidemiologicaSinan.jsp (JSP não está no backup) |
| Relatórios › Atestados | relatorioAtestado.jsp |
| Relatórios › Exames | relatorioExame.jsp |
| Relatórios › TFD | relatorioTFD.jsp |
| Relatórios › Vacinas | relatorioVacinas.jsp (JSP não está no backup) |
| Relatórios › Proced. Realizados › Proced. Ambulatoriais | relatorioProcedimento.jsp |
| Relatórios › Proced. Realizados › Proced. Coletivos | relatorioProcedimentoColetivo.jsp |
| Relatórios › Estoque | relatorioEstoque.jsp |
| Relatórios › Prontuário | relatorioProntuario.jsp |
| Relatórios › Processos Judiciais | relatorioProcessosJudiciais.jsp |
| Relatórios › Totem | relatorioTotem.jsp |
| Relatórios › Hospitalar › Convênio | relatorioHospitalarPrivado.jsp (JSP não está no backup) |
| Relatórios › Hospitalar › A.I.H. | relatorioHospitalarAIH.jsp |
| Relatórios › Hospitalar › Internação | relatorioHospitalarInternacao.jsp |
| Relatórios › CID e CIAP 2 | relatorioCID.jsp |
| Relatórios › Ouvidoria | relatorioOuvidoria.jsp |
| Relatórios › Notificação de Doenças | relatorioNotificacaoDoencas.jsp (JSP não está no backup) |
| Relatórios › Gerenc. Operadores | relatorioOperadores.jsp |
| Relatórios › Lista de Espera | relatorioListaEspera.jsp |
| Relatórios › Convênio | relatorioConvenio.jsp |
| Relatórios › Relatórios de Plano Terapêutico | relatorioPlanoTerapeutico.jsp (JSP não está no backup) |
| Relatórios › Ordem Judicial | relatorioOrdemJudicial.jsp (JSP não está no backup) |
| Cadastros › Imóveis e Domicílios › Situação de Moradia | situacaoMoradia.jsp |
| Cadastros › Imóveis e Domicílios › Zona / Localização | zonaLocalidade.jsp |
| Cadastros › Imóveis e Domicílios › Cadastro de Condição de Posse / Uso da Terra | tipoCondicaoPosse.jsp |
| Cadastros › Imóveis e Domicílios › Tipo de Domicilio | tipoDomicilio.jsp |
| Cadastros › Imóveis e Domicílios › Tipo de Material de Construção | tipoMaterialConstrucao.jsp |
| Cadastros › Imóveis e Domicílios › Tipo de Escoamento Sanitário | tipoEscoamentoSanitario.jsp |
| Cadastros › Imóveis e Domicílios › Cadastro de Tipo de Tratamento de Água | tipoTratamentoAgua.jsp |
| Cadastros › Imóveis e Domicílios › Tipo de Abastecimento de Água | tipoAbastecimentoAgua.jsp |
| Cadastros › Imóveis e Domicílios › Tipo de Destino do Lixo | tipoDestinoLixo.jsp |
| Cadastros › Imóveis e Domicílios › Tipo de imovel | tipoImovel.jsp |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Valores | vigilanciaSanitariaRegiaoValor.jsp (JSP não está no backup) |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Perguntas Vigilância | vigilanciaSanitariaPergunta.jsp (JSP não está no backup) |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › CNAE | vigilanciaSanitariaCnae.jsp (JSP não está no backup) |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Questionário Vigilância | vigilanciaSanitariaQuestionarioCad.jsp (JSP não está no backup) |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Cadastro de Perguntas | perguntaVisa.jsp (JSP não está no backup) |
| Cadastros › Vigilância em Saúde › Vigilância Sanitária › Cadastro de Questionarios | questionarioVisa.jsp (JSP não está no backup) |
| Cadastros › Vigilância em Saúde › Vigilância Ambiental › Motivo de Óbito Animal | motivoObitoAnimal.jsp (JSP não está no backup) |
| Cadastros › Fornecedor | estoqueFornecedor.jsp (JSP não está no backup) |
| Cadastros › Unidade de Serviço | unidadeServicoCadastro.jsp (JSP não está no backup) |
| Cadastros › Serviços › Grupos | servicosGrupo.jsp (JSP não está no backup) |
| Cadastros › Serviços › Serviços Contratados | servicosContratados.jsp (JSP não está no backup) |
| Cadastros › CNES › Área | cnesArea.jsp |
| Cadastros › CNES › Cadastro de Segmento | cadastroSegmento.jsp |
| Cadastros › CNES › Ajuste Profissional Imóvel | cnesAjusteProfissionalImovel.jsp |
| Cadastros › CNES › Esfera Administrativa | esferaAdministrativaCnes.jsp (JSP não está no backup) |
| Cadastros › CNES › Natureza da Organização | naturezaOrganizacaoCnes.jsp (JSP não está no backup) |
| Cadastros › CNES › Tipo de Equipe CNES | tipoEquipe.jsp |
| Cadastros › Recepção › Programa(s)/Protocolo(s) | recepcaoProtocolo.jsp (JSP não está no backup) |
| Cadastros › Recepção › Assunto(s) | recepcaoAssunto.jsp (JSP não está no backup) |
| Cadastros › P.P.I. | ppi.jsp (JSP não está no backup) |
| Cadastros › Bulário | consultaBula.jsp (JSP não está no backup) |
| Cadastros › Automatiza Vaga e Cota | automatizaVaga.jsp (JSP não está no backup) |
| Cadastros › FPO | fpo.jsp (JSP não está no backup) |
| Cadastros › Brasindice | brasindiceCadastro.jsp (JSP não está no backup) |
| Cadastros › Plano Receituário | planoReceituarioCadastro.jsp (JSP não está no backup) |
| Cadastros › SOS › Assunto | sosAssunto.jsp (JSP não está no backup) |
| Cadastros › Ligação Modular | ligacaoModularCadastro.jsp (JSP não está no backup) |
| Cadastros › Convênio › Conf. Cota Automatizada | configuracaoCota.jsp (JSP não está no backup) |
| Cadastros › Convênio › Tipo QUALICIS | tipoConsusSaude.jsp (JSP não está no backup) |
| Cadastros › Profissional › CBO › Conf. CBO | configuracaoCBO.jsp (JSP não está no backup) |
| Cadastros › Profissional › CBO › Cadastro de CBO | cadastroCBO.jsp |
| Cadastros › Profissional › CBO › Cadastro de CBO | cadastroCBO.jsp |
| Cadastros › Profissional › CBO › Config. CBO | configuracaoCBO.jsp (JSP não está no backup) |
| Cadastros › Profissional › Configuração Turno | configuracaoTurno.jsp |
| Cadastros › Profissional › Configuração de Agenda Profissional | configuracaoAgenda.jsp (JSP não está no backup) |
| Cadastros › Público › Configuração da Sigla de Prioridades | configuracaoPrioridades.jsp |
| Cadastros › Call Center Identificação | identificacaoUsuario.jsp |
| Cadastros › Cadastros Básicos › Distrito Sanitario | distritoSanitario.jsp |
| Cadastros › Cadastros Básicos › Funcionalidade | cadastroDeFuncionalidade.jsp (JSP não está no backup) |
| Cadastros › Cadastros Básicos › Pesquisa Perguntas | cadastroPesquisaPergunta.jsp (JSP não está no backup) |
| Cadastros › Cadastros Básicos › Exame Físico Perguntas | exameFisicoPergunta.jsp (JSP não está no backup) |
| Cadastros › Cadastros Básicos › Ficha Atendimento Perguntas | fichaAtendimentoPergunta.jsp (JSP não está no backup) |
| Cadastros › Cadastros Básicos › Tipo de Ocorrência | tipoOcorrencia.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Banco | cadastroBanco.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Tipo de Despesa | tipoDespesa.jsp |
| Cadastros › Cadastros Básicos › Orgão Emissor | orgaoEmissorRG.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Cadastro de Cidade | cidade.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Localidade | localidade.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Logradouro | logradouro.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Cadastro de CEP | cadastroCep.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Tipo Logradouro | tipologradouro.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Zona / Localização | zonaLocalidade.jsp |
| Cadastros › Cadastros Básicos › Endereçamento › Cadastro de País | pais.jsp |
| Cadastros › Cadastros Básicos › Denúncia | cadastroDeDenuncia.jsp (JSP não está no backup) |
| Cadastros › Cadastros Básicos › Cadastro de Situação no Mercado de Trab. | situacaoMercadoTrabalho.jsp |
| Cadastros › Cadastros Básicos › Grau de Instrução | grauInstrucao.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Raça/Cor | racaCor.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Alergia | alergia.jsp |
| Cadastros › Cadastros Básicos › Comarca | comarca.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Fórum | forum.jsp |
| Cadastros › Cadastros Básicos › Agencia Bancaria | agenciaBancaria.jsp |
| Cadastros › Cadastros Básicos › Conta Corrente | contaCorrente.jsp |
| Cadastros › Cadastros Básicos › Motivo Desfecho | motivoDesfecho.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Enunciados e Perguntas | cadastroEnunciadoPergunta.jsp |
| Cadastros › Cadastros Básicos › Respostas Questionário | respostasQuestionarios.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Seção Questionário | secaoQuestionario.jsp |
| Cadastros › Cadastros Básicos › Abreviação | abreviacao.jsp |
| Cadastros › Cadastros Básicos › Cadastro de População | cadastroPopulacao.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Tipo de Estratificação | tipoEstratificacao.jsp |
| Cadastros › Cadastros Básicos › Cadastro de Recomendação Padrão | recomendacaoPadrao.jsp |
| Cadastros › Cadastros Básicos › Grupo Usuário | cadGrupoUsuario.jsp (JSP não está no backup) |
| Cadastros › Estoque › Ação Terapêutica | estoqueAcoesTerapeuticas.jsp (JSP não está no backup) |
| Cadastros › Estoque › Grupo Produto | estoqueGruposProdutos.jsp (JSP não está no backup) |
| Cadastros › Estoque › Principio Ativo | principioAtivo.jsp |
| Cadastros › Estoque › DCB | dcb.jsp |
| Cadastros › Estoque › Competência de Estoque | competenciaEstoque.jsp |
| Cadastros › Estoque › Cadastro de Motivo de Estorno | motivoEstorno.jsp |
| Cadastros › Estoque › Subgrupo de Produtos | subgrupoProduto.jsp |
| Cadastros › Estoque › Grupo de Reposição de Produto | grupoReposicaoProduto.jsp |
| Cadastros › Estoque › Grupo de Programação de Produto | grupoProgramacaoProduto.jsp |
| Cadastros › Estoque › Conta Contábil | grupoFaturamentoProduto.jsp |
| Cadastros › Estoque › Grupo de Especificidade de Produto | grupoEspecificidadeProduto.jsp |
| Cadastros › Estoque › Rubrica | rubrica.jsp |
| Cadastros › Estoque › Cadastro de Frequência | frequencia.jsp |
| Cadastros › Estoque › Período de Reposição | estoquePeriodoReposicao.jsp |
| Cadastros › Estoque › Etiquetas de Despacho | estoqueEtiquetaVolume.jsp |
| Cadastros › Estoque › Recalcular Valor Médio Produto | recalculoValorMedio.jsp |
| Cadastros › Estoque › Órgão de Origem da Receita | orgaoOrigemReceita.jsp (JSP não está no backup) |
| Cadastros › Estoque › OBM | ontologiaBrasileiraMedicamentos.jsp |
| Cadastros › Estoque › Categoria Psicotrópico | categoriaPsicotropico.jsp (JSP não está no backup) |
| Cadastros › Mapeamento de Vacinas | vacinasCadastro.jsp (JSP não está no backup) |
| Cadastros › E-SUS › Ficha Complementar | fichaComplementar.jsp |
| Cadastros › Laboratório › Sala | salaPrestador.jsp |
| Cadastros › Laboratório › Situação de Exame | situacaoExame.jsp |
| Cadastros › Lista de Espera › Conf. Origem x Prefeitura | listaEsperaMunicipio.jsp |
| Cadastros › ACE › Cadastro de Tipo de Atividade ACE | aceTipoAtividade.jsp |
| Cadastros › ACE › Cadastro de Tipo de Depósito ACE | aceTipoDeposito.jsp |
| Cadastros › ACE › Cadastro de Tipo de Imóvel ACE | aceTipoImovel.jsp |
| Cadastros › ACE › Cadastro de Veneno ACE | aceVeneno.jsp |
| Cadastros › ACE › Cadastro de Tipo de Veneno ACE | aceTipoVeneno.jsp |
| Cadastros › ACE › Cadastro de Tipo de Tratamento ACE | aceTipoTratamento.jsp |
| Cadastros › SIPNI › Cadastro de Campanha | campanha.jsp (JSP não está no backup) |
| Cadastros › SIPNI › Cadastro de Meta Vacinal | metaVacinal.jsp (JSP não está no backup) |
| Cadastros › Exames › Configuração de Protocolos de Exames | protocoloExames.jsp |
| Cadastros › Veículo › Frota | veiculosCadastro.jsp (JSP não está no backup) |
| Cadastros › Unidade | unidadeSaude.jsp |
| Cadastros › Hospitalar › Convênio Setores | hospitalarSetoresConvenios.jsp (JSP não está no backup) |
| Cadastros › Hospitalar › Aposentos | hospitalarAposentos.jsp (JSP não está no backup) |
| Cadastros › Hospitalar › Setores/Quartos/Leitos | hospitalarSetoresQuartosLeitos.jsp (JSP não está no backup) |
| Cadastros › Plano Terapêutico Individual › Situação da Evolução | situacaoEvolucao.jsp (JSP não está no backup) |
| Cadastros › Plano Terapêutico Individual › Responsável da Recomendação da Evolução | responsavelRecomendacaoEvolucao.jsp (JSP não está no backup) |
| Ocorrências › Painel TARM | samuOcorrencias.jsp (JSP não está no backup) |
| Ocorrências › Painel Regulador | samuRegulador.jsp (JSP não está no backup) |
| Ocorrências › Finalizadas | samuOcorrenciasFinalizadas.jsp (JSP não está no backup) |
| Frota › Quadro Frota | samuQuadroFrota.jsp (JSP não está no backup) |
| Frota › Cadastro Frota | samuCadastroFrota.jsp (JSP não está no backup) |
| Frota › Combustível e Manutenção | samuManutencaoFrota.jsp (JSP não está no backup) |
| Gerencial › Cadastro Motivo Chamada | samuCadastroMotivoChamada.jsp (JSP não está no backup) |
| Gerencial › Configuração Equipe | samuCadastroEquipe.jsp (JSP não está no backup) |
| Relatórios › Ocorrências | samuRelatorioOcorrencias.jsp (JSP não está no backup) |

## Avaliação por área (12/12/2026, contagens reais das tabelas próprias, banco antigo somente leitura)
A coluna "Linhas" acima pode vir de tabela errada (o prefixo do campo é compartilhado). Conferindo as tabelas específicas de cada área sem nenhuma menção no código novo:

**Sem uso comprovado no SIGSS (tabela própria vazia ou com 1 registro de teste):**
- Ouvidoria (`tb_ouvidoria` 1, anexos 0, mensagens 0).
- Financeiro/Créditos e Débitos (`tb_lancamentos` 0, `tb_lancamento_servico` 0; só 17 tipos cadastrados).
- Serviço Social: atendimento social (`tb_atendimento_social` 0), benefícios (`tb_beneficios` 1, `tb_beneficios_atendimento` 0).
- PPDC (cadastro 5, CIDs 9, evoluções e procedimentos 0), SISVAN (19), Atividades/turmas (`tb_turma_ofic_cursos` 0).
- Questionários dinâmicos (`tb_pergunta` 0), cotas automatizadas (`tb_cota_gerada_auto` 0), plano terapêutico (0), plano de assistência familiar (0).

**A conferir (dados reais e nada equivalente encontrado no código novo):**
- Planos de saúde (`tb_planos_saude` 419) e plano diagnóstico (`tb_planos_diagnosticos` 23, com `tb_planos_diagnosticos_exam` 200): cadastros de apoio; verificar se alguma tela ou relatório os usa.
- Plano de cuidados (`tb_plano_cuidados` 125).
- SIPNI: 111.519 lançamentos individuais e tabelas de regra vacinal (1.199) e lotes (1.869). O sistema novo registra vacinação e envia à RNDS; falta confirmar se o histórico do SIPNI foi coberto pela importação de vacinação.
- Personal Health / Visualizador Único (6.568 registros): confirmar se equivale à visão geral do paciente.

As demais áreas (agenda, Consulta Integrada, Recepção, estoque, internação, odontologia, pré-natal, vigilância, laboratório, CNES, transporte, convênios) já têm rota nova; a conferência de profundidade, tela a tela, segue pendente.

### Cotas gerais/SESA/automáticas (conferido em 13/12/2026, leitura no SIGSS)
- `tb_cota_geral` (valor por período), `tb_cotas_sesa`, `tb_conf_cota_auto` e `tb_cota_gerada_auto`: **0 registros**, sem uso; não serão criadas. `tb_cotas_convenios` (3.509 registros) é a cota entre unidades, já coberta por `/agenda/cotas`; a importação das cotas antigas fica para a importação real.

### Conferência de 13/12/2026 (leitura no SIGSS)
- **Serviço Social** (atendimento, agendamento, atividade coletiva, estudo, parecer e encaminhamento social, benefícios): **0 registros** em todas as tabelas (`tb_beneficios` tem 1 cadastro); não será portado. `tb_info_sigi` (144) é cadastro do módulo SIGI, não atendimento social.
- `tb_isen_info_prontuario` (6.568): é o número de prontuário por unidade, já importado (0080).
- **Decisão do usuário (13/12/2026):** os impressos sem modelo no backup (FAM5, FAM17, ficha CISA, demais orientações) saem da lista de pendências: sem layout no banco, não eram usados de forma que se possa reproduzir; "a gente vê depois".
- **Passada final pela lista de tabelas com dados (13/12/2026):** as 170 tabelas com dados foram revistas pelo volume. As grandes (agenda, hipótese diagnóstica, exames, recepção, visitas, odontologia, estoque, vacinas, laudos, pré-natal, internação, VISA, lista de espera, prontuário por unidade, locais de chamada) têm função equivalente no sistema novo; as restantes são cadastros de apoio com 1 a 30 linhas (receituário, tipo de bloqueio, deficiência, vínculo empregatício, tipo de renda, ordem judicial, combustível etc.). Nenhuma função de volume ficou sem correspondência. É conferência por volume, não prova de paridade.
