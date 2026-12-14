# Paridade SIGSS × sistema novo

Gerado do menu real do SIGSS (`def_menus`, todas as ramificações, inclusive as que a interface nova do SIGSS não mostra e a antiga 17.12 sim). Cada linha é um item de menu com link. "coberto" = existe rota equivalente (a profundidade de cada tela está em `rotinas-sigss.md`); "lacuna" = ainda sem equivalente e precisa de decisão por uso real; "infra/legado" = administração da tecnologia antiga, a confirmar.

- **infra/legado ou fora do escopo (confirmar)**: 52
- **lacuna (avaliar uso)**: 480
- **coberto**: 37
- total de itens: 569

| Menu | JSP | Status | Rota nova |
|---|---|---|---|
| Sistema › SigACS - Imp. / Exp. | siabImportExportSigSaudeACS.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Programa(s) / Protocolo(s) | recepcaoAtendimentoPrestarInfo.jsp | lacuna (avaliar uso) | — |
| Sistema › Sisprenatal Exportador | exportadorSisprenatal.jsp | lacuna (avaliar uso) | — |
| Sistema › Transfer&ecirc;ncia de Permiss&atilde;o | transferenciaPontoAcesso.jsp | lacuna (avaliar uso) | — |
| Sistema › SAMU | samuIndex.jsp | lacuna (avaliar uso) | — |
| Sistema › Histórico Registro | historicoRegistro.jsp | lacuna (avaliar uso) | — |
| Sistema › Brasindice Importador | brasindiceImportador.jsp | lacuna (avaliar uso) | — |
| Sistema › Usuário Sistema | usuarioSistema.jsp | coberto | /usuarios |
| Sistema › Envio de SMS | smsMensagem.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Hórus › Exportador Hórus | exportadorHorus.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Hórus › Consultar Dados Hórus | consultarDadosHorus.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Liberar Recurso | retirarLock.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › E-SUS › E-SUS Exportador (CDS/RAS) | esusNovoExp20.jsp | lacuna (avaliar uso) | — |
| Sistema › E-SUS › Importar Cadastro Domiciliar | esusImportaCadDomicilio.jsp | lacuna (avaliar uso) | — |
| Sistema › SESA MV › Controle Administrativo | sesaws.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Importador SIPNI | pniImportador.jsp | lacuna (avaliar uso) | — |
| Sistema › SMS Configuração | smsConfig.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Ponto de Acesso | pontoDeAcesso.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sala de Situação | mapsTela.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Auditoria de Usuários do Serviço | auditoria.jsp | lacuna (avaliar uso) | — |
| Sistema › Cadastro de Configuração de Email | configuracaoEmail.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Configurações | configuracaoSistema.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Webservice | configuracaoWebservice.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Conf. Enc. Especialidade | configuracaoEncaminhamento.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Conf. Enc. Hospitalar | configuracaoEncaminhamentoHospitalar.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Conf. Solicitação Exame | configuracaoSolicitacaoExame.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Conf. Intervalo Consulta | configIntervaloConsulta.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Configura&ccedil;&atilde;o de Gravidade/Prioridade | configuracaoGravidade.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Conf. Agendamento Externo | configuracaoAgendamentoExterno.jsp | lacuna (avaliar uso) | — |
| Sistema › Configurações do Sistema › Conf. Agendamento Externo Padr&otilde;es | configuracaoAgendamentoExternoPadroes.jsp | lacuna (avaliar uso) | — |
| Sistema › CTMGEO Importador | ctmgeoImportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Menu - Sistema - SigACS › SigACS Auditoria | sigacsAuditoria.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Menu - Sistema - SigACS › SigACS Exportador | sigacsExportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Menu - Sistema - SigACS › SigACS Importador | sigacsImportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Menu - Sistema - SigACS › SigACS Backup | sigacsBackup.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Grupo Acesso Inf. Sigilosa | grupoAcessoInfoSigilosa.jsp | lacuna (avaliar uso) | — |
| Sistema › Trocar Senha | senhaUsuario.jsp | coberto | /login (troca de senha) |
| Sistema › Gerador de Relat&oacute;rio | geradorRelatorio.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › H&oacute;rus BNDAF › Exportador H&oacute;rus BNDAF | exportadorHorusBNDAF.jsp | lacuna (avaliar uso) | — |
| Sistema › H&oacute;rus BNDAF › Consultar Dados H&oacute;rus BNDAF | consultarDadosHorusBNDAF.jsp | lacuna (avaliar uso) | — |
| Sistema › Log de Erros | errosSistema.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Cadastro de Arquivo com Agenda de Profissionais | cadastroArquivoAgendaProfissionais.jsp | lacuna (avaliar uso) | — |
| Sistema › Conf. Envio Acertos | configEnvioAcertos.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Auditoria | auditoria2.jsp | coberto | audit_log (sem tela) |
| Sistema › Correio Interno | correioInterno.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › CNAB › Gerador CNAB | cnab.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Configuração de Relatórios | relatorio.jsp | lacuna (avaliar uso) | — |
| Sistema › Unifica&ccedil;&atilde;o de C&oacute;digo | unificacaoDeCodigo.jsp | portado: /pacientes/unificar | 0060 |
| Sistema › Importador DNE | importadorDNE.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Trocar Senha Mobile | senhaUsuarioMobile.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Configuração de Sincronização | mobileConfiguracaoImportacao.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Configuração de Painel de Chamado | configPainelChamadaUnico.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Editor 3.0 | editor3.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Menus | cadMenu.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Flow | flow.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Hórus SI-BNAFAR › Exportador Hórus SI-BNAFAR | exportadorHorusBNAFAR.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Editor / Flow › URL Documento | urlDocumento.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Reverter Unificação de Código | desunificacaoDeCodigo.jsp | portado: Desfazer no histórico de /pacientes/unificar | 0060 |
| Sistema › REDFM › Exportador Dados REDFM | exportadorREDFM.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › RAC › Exportador Dados RAC | exportadorRAC.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › SIGAF › Exportador Dados SIGAF | exportadorSIGAF.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Importador SIGTAP | datasusImportadorSIGTAP.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Relat&oacute;rio SSA2 | siabSsa2.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Exp. HIPERDIA | hiperdiaExportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Exportador SIAB | siabExportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › PNI Exportador | pniExportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Ficha D Complementar | siabFichaDComplementar.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Faturamento SIA - Ajustes e Configurações | normalizacaoDadosFaturamento.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Importador Cnes | importadorCnes.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Exportador RAAS | raasExportador.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Ajuste de Exames para Faturamento | ajusteExameFaturamento.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Importador CNES (E-SUS) | importadorCnesESUS.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › Faturamento | faturamento.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › PMA2 | PMA2.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Sistema › Sist. Min. da Sa&uacute;de › PMA2 › Ajustar Cbo - Faturamento | ajustarCboExames.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Atendimento › Serviço Social › Atendimento Social | atendimentoSocial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Lista de Espera | listaEspera.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Parecer Social | parecerSocial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Controle de Benefício | controleBeneficios.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Atividades Socio-Educativas › Cadastro de Atividades | oficinasCursos.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Importador Questionário Sócio-Econômico | importaCadEcoIndividual.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Agendamento Social | agendamentoSocial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Atendimento Social | atendimentoSocial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviço Social › Atividade Coletiva Social | atividadeColetivaSocial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Ouvidoria › Solicita&ccedil;&atilde;o | ouvidoriaSolicitacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Ouvidoria › Ouvidor | ouvidoriaOuvidor.jsp | lacuna (avaliar uso) | — |
| Atendimento › Interação com Usuário do Serviço | interacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › P.P.D.C › Cadastro P.P.D.C | ppdc.jsp | lacuna (avaliar uso) | — |
| Atendimento › SISVAN | sisvan.jsp | lacuna (avaliar uso) | — |
| Atendimento › Odontologia › Agendamento Consulta | agendamentoConsulta.jsp?is_odonto=true | lacuna (avaliar uso) | — |
| Atendimento › Odontologia › Proced. Odontol&oacute;gico | procedimentoOdontologico.jsp | coberto | /pacientes (odonto) |
| Atendimento › Odontologia › Atendimento Odonto | atendimentoOdontoAgenda.jsp | coberto | /pacientes (odonto) |
| Atendimento › Odontologia › Ficha de Atendimento Odont&oacute;logico Individual | fichaAtendimentoOdontologicoIndividual.jsp | lacuna (avaliar uso) | — |
| Atendimento › ACS › Registro de Atividades | atividadesACS.jsp | coberto | /acs |
| Atendimento › ACS › Análise Rotas | analiseRotas.jsp | lacuna (avaliar uso) | — |
| Atendimento › ACS › Cadastro de Ocorrências | ocorrencia.jsp | lacuna (avaliar uso) | — |
| Atendimento › ACS › Mapa de Atendimento | mapaAtendimentoDomi.jsp | lacuna (avaliar uso) | — |
| Atendimento › ACS › Mapa de Visitas | mapaVisitas.jsp | lacuna (avaliar uso) | — |
| Atendimento › Serviços › Entrada de Serviços | servicosEntrada.jsp | lacuna (avaliar uso) | — |
| Atendimento › Recepção | recepcaoAgendamento.jsp | portado: /recepcao | 0062 |
| Atendimento › Recepção › Agendamento | recepcaoAgendamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Recepção › Atendimento | recepcaoAtendimento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Recepção › Programa(s) / Protocolo(s) | recepcaoAtendimentoPrestarInfo.jsp | lacuna (avaliar uso) | — |
| Atendimento › APAC › Cadastro de APAC | producaoAPAC.jsp | lacuna (avaliar uso) | — |
| Atendimento › APAC › Emissão APAC | emissaoAPAC.jsp | lacuna (avaliar uso) | — |
| Atendimento › Financeiro › Créditos e Débitos | creditoDebito.jsp | lacuna (avaliar uso) | — |
| Atendimento › Financeiro › Competências do Faturamento | competenciaFaturamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Financeiro › Tipos de Lançamento | tipoLancamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Financeiro › Tipos de Serviço | lancamentoTipoServico.jsp | lacuna (avaliar uso) | — |
| Atendimento › Financeiro › Outros Serviços | lancamentoServico.jsp | lacuna (avaliar uso) | — |
| Atendimento › SOS › Chamado | sosChamado.jsp | lacuna (avaliar uso) | — |
| Atendimento › SOS › Supervisor | sosSupervisor.jsp | lacuna (avaliar uso) | — |
| Atendimento › SOS › Departamento | sosDepartamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Atividades › Inclus&atilde;o de Usu&aacute;rio na Turma | cadastroUsuarioTurma.jsp | lacuna (avaliar uso) | — |
| Atendimento › Atividades › Cadastro de Turmas | cadastroTurmas.jsp | lacuna (avaliar uso) | — |
| Atendimento › Atividades › Controle de Presen&ccedil;as | controlePresencaTurma.jsp | lacuna (avaliar uso) | — |
| Atendimento › SIPNI › Registro de Vacina | pni.jsp | coberto | /pacientes (vacina) |
| Atendimento › SIPNI › Movimento de Imunobiológico | pniMovimentoImunobiologico.jsp | lacuna (avaliar uso) | — |
| Atendimento › SIPNI › Mapeamento Imuno | mavaImuno.jsp | lacuna (avaliar uso) | — |
| Atendimento › SIPNI › Exportador SIPNI | pniExportador.jsp | lacuna (avaliar uso) | — |
| Atendimento › SIPNI › Faixa Etária | faixaEtaria.jsp | lacuna (avaliar uso) | — |
| Atendimento › SIPNI › Grupo de Faixa Etária | faixaEtariaGrupo.jsp | lacuna (avaliar uso) | — |
| Atendimento › RAAS › Atendimento | raasAtendimento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Pré-Natal › Cadastro de Gestação | sisprenatal.jsp | lacuna (avaliar uso) | — |
| Atendimento › Pré-Natal › Interrupção de Gestação | interrupcaoGestacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Pré-Natal › Pré-Natal | acompanhamentoPreNatal.jsp | coberto | /prenatal |
| Atendimento › Regulação › Controle de Solicitações | regulacaoControleSolicitacao.jsp | coberto | /regulacao |
| Atendimento › Regulação › Regulador | regulacaoRegulador.jsp | coberto | /regulacao |
| Atendimento › Público › Gerar Senha | gerarSenha.jsp | coberto | /fila |
| Atendimento › Público › Chamar Senha | gerarChamado.jsp | coberto | /fila |
| Atendimento › Público › Painel de Senha | #?painelChamado | lacuna (avaliar uso) | — |
| Atendimento › Siscan › Unidade › Exames | siscanExame.jsp | lacuna (avaliar uso) | — |
| Atendimento › Siscan › Unidade › Diagnósticos | siscanDiagnostico.jsp | lacuna (avaliar uso) | — |
| Atendimento › Siscan › Prestador › Laudos | siscanExameLaudo.jsp | lacuna (avaliar uso) | — |
| Atendimento › Siscan › Prestador › Tratamentos | siscanTratamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Siscan › Exportador Siscan | exportadorSiscan.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Consulta Integrada | atendimentoConsultaAgendaIntegrada.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Consulta Int. Público | #?agendaIntegradaPublico | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Exame Requisitado | agendamentoExameRequisitado.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Atendimento Consulta | atendimentoConsultaAgenda2.jsp | coberto | /agenda |
| Atendimento › Agendamentos › Consulta | agendamentoConsulta.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Imagem Exame | conversorDicom.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Consulta R&aacute;pida | consultaRapida.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Consulta Requisitada | agendamentoConsultaReq.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Exame | agendamentoExame.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Painel de Chamado Atendimento | #?painelChamadoConsulta | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Exame Requisitado | agendamentoExameRequisitado.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Acompanhamento P.A. | acompanhamentoPa.jsp | coberto | /pacientes (PA) |
| Atendimento › Agendamentos › Recepção | resumoCompromisso.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Acolhimento/Agendamento de Triagem | agendamentoTriagem.jsp | coberto | /agenda |
| Atendimento › Agendamentos › Acolhimento/Atendimento de Triagem | atendimentoTriagemAgenda.jsp | coberto | /pacientes (triagem) |
| Atendimento › Agendamentos › Acolhimento P.A. | acolhimentoPA.jsp | coberto | /pacientes (PA) |
| Atendimento › Agendamentos › Painel de Chamado Triagem | #?painelChamadoTriagem | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Solicita&ccedil;&atilde;o de Consulta (Totem) | solicitacaoConsultaTotem.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Configura&ccedil;&atilde;o Totem Solicita&ccedil;&atilde;o | totem-usuario.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Lista de Espera | listaEspera.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Transfer&ecirc;ncia de Agenda | transferenciaAgendaConsulta.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Painel de Confirma&ccedil;&atilde;o de Presen&ccedil;a | painelConfirmacaoPresenca.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Resumo de Compromissos | resumoCompromisso.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Transferência de Exames | transferenciaAgendaExame.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Agendamento em Grupo | agendamentoGrupo.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Calend&aacute;rio de Agendamento | calendarioAgendamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Agendamentos › Puericultura | acompanhamentoPuericultura.jsp | lacuna (avaliar uso) | — |
| Atendimento › E-SUS | esus.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Ped. Online (Dispensação) | estoquePedidoOnLineDistribuicao.jsp | coberto | /estoque/pedidos |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Ped. Online (Solicitação) | estoquePedidoOnLineSolicitacao.jsp | coberto | /estoque/pedidos |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Sa&iacute;da Estoque (Receita) | estoqueSaidaFarmacia.jsp?is_receita=true | coberto | /estoque |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Entrada de Estoque | estoqueEntrada.jsp | coberto | /estoque |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Confirma&ccedil;&atilde;o de Entrada | estoqueEntradaConfirmacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Sa&iacute;da Estoque (Transf.) | estoqueSaidaTransferencia.jsp | lacuna (avaliar uso) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Acerto de Estoque | estoqueAcerto.jsp | coberto | /estoque |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Sa&iacute;da Estoque (Farm&aacute;cia) | estoqueSaidaFarmacia.jsp | coberto | /estoque |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Confirma&ccedil;&atilde;o de recebimento | confirmacaoRecebimento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Invent&aacute;rio › Abertura | aberturaContagem.jsp | lacuna (avaliar uso) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Invent&aacute;rio › Digita&ccedil;&atilde;o dos produtos | digitacaoInventario.jsp | lacuna (avaliar uso) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Balan&ccedil;o de estoque | balancoDeEstoque.jsp | lacuna (avaliar uso) | — |
| Atendimento › Movimenta&ccedil;&atilde;o Estoque › Zerar Estoque | zeraEstoque.jsp | lacuna (avaliar uso) | — |
| Atendimento › Procedimentos › Aplica&ccedil;&atilde;o Medicamentos | aplicacaoMedicamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Procedimentos › Coletivos | procedimentoColetivo.jsp | portado: /atividades-coletivas | 0061 |
| Atendimento › Procedimentos › Ambulatoriais | procedimentoAmbulatorial.jsp | coberto | /pacientes (procedimento) |
| Atendimento › Procedimentos › Odontol&oacute;gicos | procedimentoOdontologico.jsp | coberto | /pacientes (odonto) |
| Atendimento › TFD › Laudo TFD | tfdSolicitacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › TFD › Controle TFD | tfdAnalise.jsp | lacuna (avaliar uso) | — |
| Atendimento › Recepção › Cadastro de Fila | atbaFila.jsp | portado: /recepcao/filas | 0062 |
| Atendimento › Recepção › Fila | recepcaoFila.jsp | coberto | /fila |
| Atendimento › Recepção › Recepção | atbaRecepcao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Recepção › Painel de Chamado Fila | #?painelChamadoFila | lacuna (avaliar uso) | — |
| Atendimento › Recepção › Recepcão SIGRAH | atbaRecepcaoChamado.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Despesas Interna&ccedil;&atilde;o | hospitalarInternacaoDespesas.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Evolu&ccedil;&atilde;o Enfermagem | hospitalarEvolucaoEnfermagem.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Transf. Prof. Resp. | hospitalarTransferenciaProfissional.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › A.I.H. Faturamento | hospitalarAIHFaturamento.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Recepção Convênio | hospitalarRecepcaoConvenio.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Atendimento Ambulatorial | hospitalarAtendimentoAmbulatorial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Despesas Hospitalares | hospitalarDespesas.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Atendimento M&eacute;dico | hospitalarAtendimentoAgenda.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Solicita&ccedil;&atilde;o de cirurgia eletiva | solicitacaoCirurgia.jsp | coberto | /cirurgia |
| Atendimento › Hospitalar › Atendimento de cirurgia eletiva | atendimentoCirurgia.jsp | coberto | /cirurgia |
| Atendimento › Hospitalar › Cadastro de A.I.H. | hospitalarAIH.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Emiss&atilde;o de A.I.H. | hospitalarEmissaoAIH.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Fila de Internação | filaInternacao.jsp | coberto | /internacao (parcial) |
| Atendimento › Hospitalar › Internação Hospitalar | hospitalarInternacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Alta de Interna&ccedil;&atilde;o | hospitalarAlta.jsp | lacuna (avaliar uso) | — |
| Atendimento › Hospitalar › Transf. Entre Leitos | hospitalarTransferencia.jsp | lacuna (avaliar uso) | — |
| Atendimento › Ouvidoria › Ouvidor | ouvidoriaOuvidor.jsp | lacuna (avaliar uso) | — |
| Atendimento › Ouvidoria › Solicita&ccedil;&atilde;o | ouvidoriaSolicitacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Visualizador Unico › Personal Health | personalHealth.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Atendimento - Visita de Agentes | vigilanciaSanitariaVisitaAgente.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Emiss&atilde;o de Licen&ccedil;as | vigilanciaSanitariaEmissaoLicencas.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Multa e Infrações | vigilanciaSanitariaAplicacaoMulta.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Emiss&atilde;o de Licen&ccedil;as | vigilanciaSanitariaEmissaoLicencas.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Renovação de Licenças | vigilanciaSanitariaRenovacaoLicenca.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Zoonozes e Animais | vigilanciaAmbientalZoonoze.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Epidemiol&oacute;gica › Aplica&ccedil;&atilde;o de Vacina | vigilanciaEpidemioAplicacaoVacina.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Epidemiol&oacute;gica › Declaração de Óbito | vigilanciaEpidemioDeclaracaoObito.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Epidemiol&oacute;gica › Declaração de Nascido Vivo | nascidoVivo.jsp | lacuna (avaliar uso) | — |
| Atendimento › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Epidemiol&oacute;gica › Not. Doen&ccedil;as (SINAN) | vigilanciaEpidemioSinan.jsp | lacuna (avaliar uso) | — |
| Atendimento › Tele Orientação › Tele Orientação Procedimento | teleOrientacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Tele Orientação › Monitoramento | monitoramentoTeleOrientacao.jsp | lacuna (avaliar uso) | — |
| Atendimento › Veiculos › Agendamento de Viagem | agendamentoViagem.jsp | lacuna (avaliar uso) | — |
| Atendimento › Laborat&oacute;rio › Coleta de Material | laboratorioColetaMaterial.jsp | lacuna (avaliar uso) | — |
| Atendimento › Laborat&oacute;rio › Resultado de Exames | laboratorioEntregaResultado.jsp | coberto | /laboratorio |
| Atendimento › Laborat&oacute;rio › Resultados de Exames Restrito | atendimentoImpressaoResultado.jsp | lacuna (avaliar uso) | — |
| Atendimento › Laborat&oacute;rio › Emiss&atilde;o / Entrega de Resultado | labVisualizarImprimirLaudos.jsp | lacuna (avaliar uso) | — |
| Atendimento › Faturamento › Profissional Faturamento | profissionalFaturamento.jsp | coberto | /faturamento |
| Atendimento › Faturamento › Autenticação | listaCodeBar.jsp | lacuna (avaliar uso) | — |
| Atendimento › Prestador › Lista Presen&ccedil;a › Atendimento Exame | atendimentoExame.jsp | coberto | /laboratorio |
| Atendimento › Prestador › Lista Presen&ccedil;a › Confirmação Resultado | confirmaResultadoExame.jsp | coberto | /laboratorio |
| Atendimento › Prestador › Lista Presen&ccedil;a › Consulta | atendimentoConsulta.jsp | lacuna (avaliar uso) | — |
| Atendimento › Prestador › Lista Presen&ccedil;a › Exame | atendimentoExame.jsp | coberto | /laboratorio |
| Atendimento › Plano Terapêutico Individual | planoTerapeutico.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Social | relatorioSocial.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Sisvan | relatorioServicoSocial.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Ouvidoria | relatorioOuvidoria.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Odontol&oacute;gico | relatorioOdonto.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Relatório Pré-Natal | relatorioSisprenatal.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Vigil&acirc;ncia › Vigil&acirc;ncia Sanit&aacute;ria | relatorioVigilanciaSanitaria.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › P.P.D.C. | relatorioPPDC.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Ordem de Servi&ccedil;o | relatorioOrdemServico.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Cadastrais | relatorioCadastrais.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Serviços | relatorioServicos.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Extrato de Custo | relatorioExtratoCusto.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Oficinas e Cursos | relatorioOficinasCursos.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Recepção | relatorioRecepcao.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Contratos | relatorioContratos.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Associados | relatorioAssociados.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Financeiro | relatorioFinanceiro.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › P.P.D.C | relatorioPPDC.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › SISVAN | relatorioServicoSocial.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Atividades das ACS | relatorioACS.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › S&oacute;cio Econ&ocirc;mico Domiciliar | relatorioSocioEcoDomiciliar.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › S&oacute;cio Econ&ocirc;mico Individual | relatorioSocioEcoIndividual.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Consultas | relatorioConsulta.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › APAC | relatorioAPAC.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › SOS | relatorioSos.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › SIPNI | relatorioVacinaSIPNI.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Faturamento SUS | relatorioFaturamentoSUS.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Planejamento Famíliar | relatorioPlanejamentoFamiliar.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › PMAQ | relatorioPmaq.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › SIAB | relatorioSIAB.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › RAAS | relatorioRAAS.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Siscan | relatorioSiscan.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Correspondência | relatorioCorrespondencia.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › E-SUS | relatorioESUS.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Relat&oacute;rios › Gestão | relatorioGestor.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Vigilância em Saúde › Vigilância Ambiental | relatorioVigilanciaAmbiental.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Vigilância em Saúde › SINAN | relatorioVigilanciaEpidemiologicaSinan.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Atestados | relatorioAtestado.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Importação de Visitas | relatorioImportAcs.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Exames | relatorioExame.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › TFD | relatorioTFD.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Vacinas | relatorioVacinas.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Proced. Realizados › Proced. Ambulatoriais | relatorioProcedimento.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Proced. Realizados › Proced. Coletivos | relatorioProcedimentoColetivo.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › PMAQ | relatorioPMAQ.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Fila/Recep&ccedil;&atilde;o | relatorioAtbaRecepcao.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Estoque | relatorioEstoque.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Relatorio SMS | relatorioSMS.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Relat&oacute;rios › Prontu&aacute;rio | relatorioProntuario.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Processos Judiciais | relatorioProcessosJudiciais.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Totem | relatorioTotem.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Hospitalar › Convênio | relatorioHospitalarPrivado.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Hospitalar › A.I.H. | relatorioHospitalarAIH.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Hospitalar › Interna&ccedil;&atilde;o | relatorioHospitalarInternacao.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › CID e CIAP 2 | relatorioCID.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Ouvidoria | relatorioOuvidoria.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Relatório de Interações com Usuários do Serviço | relatorioInteracaoUsuario.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Notifica&ccedil;&atilde;o de Doen&ccedil;as | relatorioNotificacaoDoencas.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Med. Controlado | relatorioPsicotropicos.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Gerenc. Operadores | relatorioOperadores.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Viagem | relatorioViagem.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Acolhimento/Triagem | relatorioTriagem.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Lista&nbsp;de&nbsp;Espera | relatorioListaEspera.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Conv&ecirc;nio | relatorioConvenio.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Faturamento | relatorioFaturamento.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Relatórios de Plano Terapêutico | relatorioPlanoTerapeutico.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Ordem Judicial | relatorioOrdemJudicial.jsp | lacuna (avaliar uso) | — |
| Cadastros › Plano Diagnóstico | planoDiagnosticoCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Imóveis e Domicílios | imobiliarioFamiliar.jsp | coberto | /territorio |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Controle Familiar | controleFamiliar.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Controle Membros Familiares | controleMembrosFamiliares.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Situação de Moradia | situacaoMoradia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Zona / Localiza&ccedil;&atilde;o | zonaLocalidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Cadastro de Condição de Posse / Uso da Terra | tipoCondicaoPosse.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de Domicilio | tipoDomicilio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de Acesso ao Domicílio | tipoAcessoDomicilio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de Material de Construção | tipoMaterialConstrucao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de Escoamento Sanitário | tipoEscoamentoSanitario.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Cadastro de Tipo de Tratamento de Água | tipoTratamentoAgua.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de Abastecimento de Água | tipoAbastecimentoAgua.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de Destino do Lixo | tipoDestinoLixo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Im&oacute;veis e Domic&iacute;lios › Tipo de imovel | tipoImovel.jsp | lacuna (avaliar uso) | — |
| Cadastros › Procedimento › Procedimento | procedimentos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Procedimento › Procedimento Configuração | procedimentoConfiguracao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Cad. Estabelecimento Visa (Contribuinte) | vigilanciaSanitariaContribuinte.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Região Sanitária | regiaoSanitaria.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Valores | vigilanciaSanitariaRegiaoValor.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Perguntas Vigil&acirc;ncia | vigilanciaSanitariaPergunta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › CNAE | vigilanciaSanitariaCnae.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Question&aacute;rio Vigil&acirc;ncia | vigilanciaSanitariaQuestionarioCad.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Tipo de Estabelecimento | tipoEstabelecimento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Motivo de Atendimento | motivoAtendimentoVisa.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Cadastro de Perguntas | perguntaVisa.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Sanit&aacute;ria › Cadastro de Questionarios | questionarioVisa.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Animal | vigilanciaAmbientalAnimal.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Esp&eacute;cie | vigilanciaAmbientalEspecie.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Raças | vigilanciaAmbientalRaca.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Vacinas | vigilanciaAmbientalVacina.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Pelagens | vigilanciaAmbientalPelagem.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Porte do Animal | vigilanciaAmbientalPorteAnimal.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Adoção Animal | vigilanciaAmbientalAdocaoAnimal.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Reg. Proc. Animal | viasProcedimentoRealizado.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Vigil&acirc;ncia Ambiental › Motivo de Óbito Animal | motivoObitoAnimal.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Tipo de Notificacao de Receita | tipoNotificacaoReceita.jsp | lacuna (avaliar uso) | — |
| Cadastros › Vigil&acirc;ncia em Sa&uacute;de › Requisição de Notificação de Receita | requisicaoNotificacaoReceita.jsp | lacuna (avaliar uso) | — |
| Cadastros › Fornecedor | estoqueFornecedor.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastro de Feriados e Recessos | feriado.jsp | lacuna (avaliar uso) | — |
| Cadastros › Unidade de Serviço | unidadeServicoCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Serviços › Grupos | servicosGrupo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Serviços › Serviços Contratados | servicosContratados.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Micro-&Aacute;rea | cnesMicroArea.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › &Aacute;rea | cnesArea.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Equipe | cnesEquipe.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Cadastro de Segmento | cadastroSegmento.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Equipe Equivalente | cadastroEquipeEquivalente.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Ajuste Profissional Im&oacute;vel | cnesAjusteProfissionalImovel.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Ajuste Im&oacute;vel | cnesAjusteImovel.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Esfera Administrativa | esferaAdministrativaCnes.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Natureza da Organiza&ccedil;&atilde;o | naturezaOrganizacaoCnes.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Convenio CNES | convenioCnes.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Grupo de Tipo Equipe CNES | grupoTipoEquipe.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Tipo de Equipe CNES | tipoEquipe.jsp | lacuna (avaliar uso) | — |
| Cadastros › CNES › Habilitação CNES/SIGTAP | habilitacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Recepção › Programa(s)/Protocolo(s) | recepcaoProtocolo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Recepção › Assunto(s) | recepcaoAssunto.jsp | lacuna (avaliar uso) | — |
| Cadastros › P.P.I. | ppi.jsp | lacuna (avaliar uso) | — |
| Cadastros › Bul&aacute;rio | consultaBula.jsp | lacuna (avaliar uso) | — |
| Cadastros › Automatiza Vaga e Cota | automatizaVaga.jsp | lacuna (avaliar uso) | — |
| Cadastros › FPO | fpo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Prestadores e Contratos | prestadoresContratos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Brasindice | brasindiceCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Plano Receituário | planoReceituarioCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › SOS › Assunto | sosAssunto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Serviço Social › Cadastro de Benefício | cadastroBeneficio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Serviço Social › Modalidade de Benefício | socialModalidadeBeneficio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Serviço Social › Tipo de Atendimento Social | cadastroTipoAtendimentoSocial.jsp | lacuna (avaliar uso) | — |
| Cadastros › Ligação Modular | ligacaoModularCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Convênio › Cad. Conv&ecirc;nio | cadastroConvenio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Convênio › Conf. Cota Automatizada | configuracaoCota.jsp | lacuna (avaliar uso) | — |
| Cadastros › Convênio › Gerar Cotas Automatizada | cotaGeradaAutomatica.jsp | lacuna (avaliar uso) | — |
| Cadastros › Convênio › Tipo QUALICIS | tipoConsusSaude.jsp | lacuna (avaliar uso) | — |
| Cadastros › Convênio › Subtipo QUALICIS | cadastroSubtipoComsus.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Profissionais | profissionalSaude.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › CBO › Conf. CBO | configuracaoCBO.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › CBO › Cadastro de CBO | cadastroCBO.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › CBO › Cadastro de CBO | cadastroCBO.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › CBO › Config. CBO | configuracaoCBO.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Órgão de Classe | profissionalOrgaoClasse.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Escala | escala.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Especialidade CNES | cadastroEspecialidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Configura&ccedil;&atilde;o Turno | configuracaoTurno.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Configuração de Agenda Profissional | configuracaoAgenda.jsp | lacuna (avaliar uso) | — |
| Cadastros › Profissional › Tipo de Profissional | tipoProfissionalSaude.jsp | lacuna (avaliar uso) | — |
| Cadastros › Público › Guichê | guicheAtendimentoPublico.jsp | lacuna (avaliar uso) | — |
| Cadastros › Público › Tipo de Atendimento | tipoAtendimentoPublico.jsp | lacuna (avaliar uso) | — |
| Cadastros › Público › Configuração da Sigla de Prioridades | configuracaoPrioridades.jsp | lacuna (avaliar uso) | — |
| Cadastros › Call Center Identificação | identificacaoUsuario.jsp | lacuna (avaliar uso) | — |
| Cadastros › Correspondência › Mensagens para Correspondência | correspondencia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Configura&ccedil;&atilde;o de Protocolos e Pr&eacute;-requisitos | confProtocolo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Competências SUS | competenciaSus.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Unidade de Medida | unidadeMedida.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Tipo de Telefone | tipoTelefone.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Mantenedora | mantenedoraCnes.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Dietas | dieta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Distrito Sanitario | distritoSanitario.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Perguntas | pergunta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Funcionalidade | cadastroDeFuncionalidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Região | regiao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Carater de Atendimento | caraterAtendimento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Acondicionamento | acondicionamento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Unidade Organizacional | unidadeOrganizacional.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Instalação Física | instalacaoFisica.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Serviço Especializado | servicoEspecializado.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Tipo de Saída | tipoSaidaEncaminhamento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Serviços Ofertados | servicoCnes.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Distância entre Unidades | kmEstimadaLimo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Org. Assist. Estru. | organizacaoAssistencialEstrutural.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Pesquisa Perguntas | cadastroPesquisaPergunta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Exame Físico Perguntas | exameFisicoPergunta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Ficha Atendimento Perguntas | fichaAtendimentoPergunta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Tipo de Ocorrência | tipoOcorrencia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Comunidade Quilombola | quilombolaComunidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Banco | cadastroBanco.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Etnia | etnia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Tipo de Renda | tipoRenda.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Tipo de Despesa | tipoDespesa.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Orgão Emissor | orgaoEmissorRG.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Cadastro de Estado | estado.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Cadastro de Cidade | cidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Localidade | localidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Logradouro | logradouro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Cadastro de CEP | cadastroCep.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Cadastro de Nacionalidade | nacionalidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Tipo Logradouro | tipologradouro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Zona / Localiza&ccedil;&atilde;o | zonaLocalidade.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Endereçamento › Cadastro de País | pais.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Orgão Emissor Aih | aihOrgaoEmissor.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Denúncia | cadastroDeDenuncia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Situação no Mercado de Trab. | situacaoMercadoTrabalho.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Grau de Instru&ccedil;&atilde;o | grauInstrucao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Ra&ccedil;a/Cor | racaCor.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Religi&atilde;o | religiao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Estado Civil | estadocivil.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Grau de Parentesco | organizacaoFamiliar.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › CIAP - Classificacao Internacional de Atencao Primaria | ciap.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › CIAP - Classificacao Internacional de Atencao Primaria › Cadastro de CIAP | ciap.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Motivo de Bloqueio | tipoBloqueio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Alergia | alergia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Comarca | comarca.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Fórum | forum.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Defici&ecirc;ncia | deficiencia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Benef&iacute;cio | cadastroBeneficio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Ordem Judicial | ordemjudicial.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Agencia Bancaria | agenciaBancaria.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Conta Corrente | contaCorrente.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Motivo Desfecho | motivoDesfecho.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Question&aacute;rios Din&acirc;micos | cadQuestionario.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Enunciados e Perguntas | cadastroEnunciadoPergunta.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Respostas Question&aacute;rio | respostasQuestionarios.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Se&ccedil;&atilde;o Question&aacute;rio | secaoQuestionario.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Local de Ocorrência | localOcorrencia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Abreviação | abreviacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Tipo de Interação | tipoInteracao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Vinculo Empregaticio | cadVinculoEmpregaticio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Concentração | concentracao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de População | cadastroPopulacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Tipo de Estratificação | tipoEstratificacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Recomendação Padrão | recomendacaoPadrao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Cadastro de Estratificação de Risco | estratificacaoRisco.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Grupo Usuario Correio Int. | grupoUsuarioCorreioInterno.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Grupo Usu&aacute;rio | cadGrupoUsuario.jsp | lacuna (avaliar uso) | — |
| Cadastros › Cadastros B&aacute;sicos › Motivo Cancelamento | motivoCancelamento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Plano de Saúde | planoSaude.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Produtos / Materiais | estoqueCadastroProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Fabricante | estoqueFabricante.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Apresentação / Unidade | estoqueApresentacaoProdutos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Ação Terapêutica | estoqueAcoesTerapeuticas.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Grupo Produto | estoqueGruposProdutos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Produtos Perfil | estoqueProdutoPerfil.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Principio Ativo | principioAtivo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Centro de Custo | estoqueCentroCusto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Estoque | estoque.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Cadastro de Posologia | posologiaMedicamento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Medicamento RENAME | medicamentoRename.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Via de Administração | viaAdministracao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › DCB | dcb.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Mot. N&atilde;o Entrega Medicamento | motivoNaoEntregaMedicamento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Arquivo Remune e Rename | arquivoRename.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Compet&ecirc;ncia de Estoque | competenciaEstoque.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Cadastro de Motivo de Estorno | motivoEstorno.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Classe de Produto | grupoProdClasse.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Subclasse de Produto | grupoProdSubclasse.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Subgrupo de Produtos | subgrupoProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Grupo de Reposição de Produto | grupoReposicaoProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Grupo de Programação de Produto | grupoProgramacaoProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Conta Contábil | grupoFaturamentoProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Grupo de Especificidade de Produto | grupoEspecificidadeProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Endereço de Estoque | estoqueEndereco.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Rubrica | rubrica.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Fonte do Recurso | fonteRecurso.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Tipo de Entrada de Estoque | tipoEntradaEstoque.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Lote | cadastroLoteProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Tipo de Acerto de Estoque | tipoAcertoEstoque.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Endereço de Estoque x Produto | estoqueEnderecoProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Cadastro de Frequência | frequencia.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Cota de Produtos / Materiais | estoqueCotaProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Período de Reposição | estoquePeriodoReposicao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Tipo de Saída/Transferência de Estoque | tipoSaidaEstoque.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Etiquetas de Despacho | estoqueEtiquetaVolume.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Tipo de Receituário | tipoReceita.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Tipo Hórus | tipoHorus.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Cadastros › Estoque › Etiquetas de identificação | estoqueEtiquetaIdentificacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Recalcular Valor Médio Produto | recalculoValorMedio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Órgão de Origem da Receita | orgaoOrigemReceita.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › OBM | ontologiaBrasileiraMedicamentos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Estoque › Tipo Movimentação SIGAF | tipoMovimentacaoSIGAF.jsp | infra/legado ou fora do escopo (confirmar) | — |
| Cadastros › Estoque › Categoria Psicotrópico | categoriaPsicotropico.jsp | lacuna (avaliar uso) | — |
| Cadastros › Mapeamento de Vacinas | vacinasCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Marcadores de Consumo Alimentar | cadastroFichaConsumoAlimentar.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Cadastro Domiciliar | imobiliarioFamiliar.jsp | coberto | /territorio |
| Cadastros › E-SUS › Atendimento Domiciliar | fichaAtendiDomi.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Ficha de Avaliação de Elegibilidade | fichaAvalElegi.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Ficha de Atendimento Individual | fichaAtendiIndiv.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Ficha de Atendimento Odont&oacute;logico Individual | fichaAtendimentoOdontologicoIndividual.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Ficha Complementar | fichaComplementar.jsp | lacuna (avaliar uso) | — |
| Cadastros › E-SUS › Cuidados Compartilhados | cuidadoCompartilhado.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Materiais de Coleta | labMaterial.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Bancada (Setores) | labBancada.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Meios de Coleta | labRecipiente.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Base para Exames | baseExames.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Cad. Laudo Padr&atilde;o | laudoPadrao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Sala | salaPrestador.jsp | lacuna (avaliar uso) | — |
| Cadastros › Laboratório › Situação de Exame | situacaoExame.jsp | lacuna (avaliar uso) | — |
| Cadastros › Lista de Espera › Motivo de Atendimento | motivoAtendimento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Lista de Espera › Conf. Origem x Prefeitura | listaEsperaMunicipio.jsp | lacuna (avaliar uso) | — |
| Cadastros › Lista de Espera › Transf. de Uni. Solic. da Lista de Espera | transferenciaUnidadeListaEspera.jsp | lacuna (avaliar uso) | — |
| Cadastros › Lista de Espera › Grupo Unidade Regulação | grupoUnidadeRegulacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › ACE › Cadastro de Tipo de Atividade ACE | aceTipoAtividade.jsp | lacuna (avaliar uso) | — |
| Cadastros › ACE › Cadastro de Tipo de Depósito ACE | aceTipoDeposito.jsp | lacuna (avaliar uso) | — |
| Cadastros › ACE › Cadastro de Tipo de Imóvel ACE | aceTipoImovel.jsp | lacuna (avaliar uso) | — |
| Cadastros › ACE › Cadastro de Veneno ACE | aceVeneno.jsp | lacuna (avaliar uso) | — |
| Cadastros › ACE › Cadastro de Tipo de Veneno ACE | aceTipoVeneno.jsp | lacuna (avaliar uso) | — |
| Cadastros › ACE › Cadastro de Tipo de Tratamento ACE | aceTipoTratamento.jsp | lacuna (avaliar uso) | — |
| Cadastros › CID - Cadastro Internacional de Doen&ccedil;as › Protocolo de Conduta CID | cidProtocoloConduta.jsp | lacuna (avaliar uso) | — |
| Cadastros › CID - Cadastro Internacional de Doen&ccedil;as › Cadastro CID | cadastroCID.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cadastro de Lote | pniLoteProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cadastro de Imuno | pniProduto.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cadastro de Campanha | campanha.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cadastro de Meta Vacinal | metaVacinal.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cad. Motivo de Indicação | pniMotivoIndicacao.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cadastro de Faixa Etária | pniFaixaEtaria.jsp | lacuna (avaliar uso) | — |
| Cadastros › SIPNI › Cadastro de Fabricante | pniFabricante.jsp | lacuna (avaliar uso) | — |
| Cadastros › Exames › Configura&ccedil;&atilde;o de Protocolos de Exames | protocoloExames.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Frota | veiculosCadastro.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Fabricante | veiculosFabricantes.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Tipo de Combustível | veiculosCombustivel.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Abastecimento | veiculoAbastecimento.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Manutenção | veiculoManutencao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Km Estimado | viagemKmEstimado.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Cad. Tipo Agenda. Viagem | tipoAgendamentoViagem.jsp | lacuna (avaliar uso) | — |
| Cadastros › Veículo › Tipo de Veiculos | veiculoTipo.jsp | lacuna (avaliar uso) | — |
| Cadastros › Unidade | unidadeSaude.jsp | lacuna (avaliar uso) | — |
| Cadastros › Usuário do Serviço | cadastroPaciente.jsp | coberto | /pacientes |
| Cadastros › Cota Geral | cadastroCotaGeral.jsp | lacuna (avaliar uso) | — |
| Cadastros › Hospitalar › Conv&ecirc;nio Setores | hospitalarSetoresConvenios.jsp | lacuna (avaliar uso) | — |
| Cadastros › Hospitalar › Aposentos | hospitalarAposentos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Hospitalar › Setores/Quartos/Leitos | hospitalarSetoresQuartosLeitos.jsp | lacuna (avaliar uso) | — |
| Cadastros › Plano Terapêutico Individual › Situação da Evolução | situacaoEvolucao.jsp | lacuna (avaliar uso) | — |
| Cadastros › Plano Terapêutico Individual › Responsável da Recomendação da Evolução | responsavelRecomendacaoEvolucao.jsp | lacuna (avaliar uso) | — |
| SISPRENATAL | sisprenatal.jsp | lacuna (avaliar uso) | — |
| Ocorr&ecirc;ncias › Painel TARM | samuOcorrencias.jsp | lacuna (avaliar uso) | — |
| Ocorr&ecirc;ncias › Painel Regulador | samuRegulador.jsp | lacuna (avaliar uso) | — |
| Ocorr&ecirc;ncias › Finalizadas | samuOcorrenciasFinalizadas.jsp | lacuna (avaliar uso) | — |
| Frota › Quadro Frota | samuQuadroFrota.jsp | lacuna (avaliar uso) | — |
| Frota › Cadastro Frota | samuCadastroFrota.jsp | lacuna (avaliar uso) | — |
| Frota › Combust&iacute;vel e Manuten&ccedil;&atilde;o | samuManutencaoFrota.jsp | lacuna (avaliar uso) | — |
| Gerencial › Cadastro Motivo Chamada | samuCadastroMotivoChamada.jsp | lacuna (avaliar uso) | — |
| Gerencial › Configura&ccedil;&atilde;o Equipe | samuCadastroEquipe.jsp | lacuna (avaliar uso) | — |
| Relat&oacute;rios › Ocorr&ecirc;ncias | samuRelatorioOcorrencias.jsp | lacuna (avaliar uso) | — |

## Uso real (últimos 90 dias, `tb_relatorio_historico`) e situação
Impressos gerados no SIGSS: o que mais sai é o que não pode faltar.
| Impresso | Gerações em 90 dias | Sistema novo |
|---|---|---|
| Evolução de Enfermagem | 11.332 | feito: `/imprimir/evolucao-enfermagem/[paciente]` |
| Receita (SERVICE_PRESCRIPTION) | ~21 mil (12 meses: 86 mil) | feito: `/imprimir/receita/[id]` |
| Laudo de análise laboratorial | 3.362 | feito: `/imprimir/laudo/[id]` |
| Requisição de exames | ~6 mil | feito: `/imprimir/exames/[paciente]` |
| Atestado / declaração | ~5,7 mil | feito, com os 5 tipos e o texto do original: `/imprimir/atestado/[id]` |
| Guia de encaminhamento | ~5 mil | feito: `/imprimir/encaminhamento/[id]` |
| Laudo para solicitação/autorização (AIH) | 1.586 | feito: `/imprimir/laudo-aih/[internação]` |
| Relatório de Consulta(s) | 1.395 | feito: `/relatorios` (por profissional) |
| Relatório de Estoque | 1.080 | parcial: tela `/estoque` (saldo e movimentações), sem impressão |
| Relatório de Exames | 381 | feito: `/relatorios` |
| Transferência de agendamentos | 218 | feito: botão Transferir na `/agenda` |
| Guia de transferência de estoque | 157 | feito: `/imprimir/guia-transferencia/[pedido]` |
| Medicamentos controlados + termos de abertura/encerramento | 62 | parcial: `/relatorios` lista as movimentações; termos **faltam** |
| e-SUS, SI-PNI, SINAN, SIA | ~330 | e-SUS e SIA: exportações do sistema novo; SI-PNI: relatório de doses em `/relatorios`; SINAN **falta** |

## Dados históricos já importados para `saude_migrado`
- Gestações: 135 ativas (risco 85/9/41, igual ao painel do SIGSS) + 287 encerradas desde 2025.
- Atestados: 23.751 de 23.756 do último ano (5 sem profissional correspondente).
- Risco familiar: 23.667 avaliações importadas (as demais eram repetidas ou de famílias inativas); classe e escore ficam como no SIGSS.
- **Falta importar**: plano de cuidados e puericultura.

## Regras conferidas contra o banco antigo
- Risco familiar: escore e classe batem em 99,1% dos 60 mil registros (as 517 divergências são registros antigos de versão anterior do formulário); a classe R1/R2/R3 não diverge em nenhum registro com pontuação.
- Atestado: o SIGSS grava `fim = início + dias` no afastamento (data de retorno; 79.899 registros) e `início + dias - 1` na licença-maternidade. O sistema novo segue o mesmo.

## Funções do SIGSS ainda sem equivalente (por prioridade de uso)
1. Laudo AIH, guia de transferência de estoque, transferência de agendamento, termos de controlados.
2. Lista de problemas/condições, plano de cuidados, puericultura, risco de saúde bucal.
3. Cadastros auxiliares (convênio, cotas, fornecedores, plano de saúde, veículos/viagem, ouvidoria, serviço social, PPDC, SINAN, SISVAN).
4. Importação do histórico acima e conferência de cada tela contra o JSP original (disposição de campos).

## Atualização (rodada seguinte)
- Termos de abertura/encerramento do livro de controlados: feito (`/imprimir/termo-controlados`, link em `/relatorios`).
- Lista de problemas/condições: feito, com 3.402 problemas importados.
- Antropometria histórica: 38.835 medições (peso/altura, desde 01/12/2025) importadas para a triagem; 8.073 ficaram de fora por falta de profissional com o mesmo CNS.
- **Risco de saúde bucal**: FEITO (ver abaixo). Antes estava bloqueado.
- ~~Risco de saúde bucal bloqueado~~: As 692 avaliações do último ano usam a edição 3 do formulário, cujas perguntas e pesos não estão no backup (o JSP presente é a edição anterior, com colunas que ficam nulas nos dados atuais). Precisa do formulário atual do SIGSS para reproduzir a pontuação.
- Frequência na prescrição (SIGSS grava dose, frequência e duração em campos): no sistema novo vão na posologia em texto livre da receita, que sai no impresso. Não há campos separados.
- Puericultura (6 registros em 90 dias) e plano de cuidados (46): uso muito baixo; ficam para depois dos itens de maior uso.
- Telas conferidas no navegador (login de teste local): menu agrupado, prontuário com problemas, atestados e receitas importados, impresso do atestado.

## Cadastros auxiliares: uso real no SIGSS (linhas no banco / criadas nos últimos 90 dias)
| Função | Total | 90 dias | Decisão |
|---|---|---|---|
| Veículos | 13 | 0 | sem uso; não portar agora |
| Viagem / passageiros (TFD) | 9 / 8 | 0 | sem uso; o encaminhamento TFD já está na Regulação |
| Cotas (cota geral) | 0 | 0 | vazio; não portar |
| Ouvidoria | 1 | 0 | sem uso |
| Convênios | 10 | 1 | cadastro de referência; portar só se o faturamento por convênio for retomado |
| SINAN (notificações) | 3.836 | 38 | importadas 234 notificações do último ano para `/vigilancia`; ficha impressa em `/imprimir/notificacao/[id]` (link "Ficha" em `/vigilancia`) |
Conclusão: não há função de uso corrente nesses grupos que o sistema novo deixe de ter, exceto a ficha SINAN, o formulário de risco de saúde bucal (aguardando a captura da edição 3) e o alinhamento fino de campos tela a tela.

## Risco de saúde bucal (edição 3) — feito
O formulário não está no backup, mas o SIGSS grava em cada coluna os **pontos da resposta**. Com isso deduzi a regra dos dados: total = soma dos 24 critérios (confere em 692 de 692 registros); classe: baixo 0–5, médio 6–14, alto ≥ 15; formulário infantil (0–5 anos): alto ≥ 13. Importadas 687 avaliações do último ano com total e classe idênticos aos do SIGSS (0 divergências; 5 sem profissional correspondente). O formulário novo mostra os critérios com 0–3 pontos; os **rótulos das opções de resposta** (o que vale 1, 2 ou 3 em cada pergunta) não constam no backup e precisam ser conferidos contra a tela original.

## Disposição dos campos: prescrição
A grade de prescrição do SIGSS tem Medicamento, Concentração, Posologia, Via(s) de administração, Qtde, Dose e Frequência/Duração. A receita do sistema novo ganhou **Via de administração** e **Frequência / duração** (migração 0050), que saem no impresso e no prontuário. Dose segue dentro da posologia.

## Plano de cuidados e puericultura — feitos
Plano de cuidados (tipo, letramento funcional, adesão, autocuidado, estágio motivacional, suporte familiar e social, problemas, considerações, início/fim) e acompanhamento de puericultura (um aberto por vez) no prontuário, migração 0051. Histórico antigo (46 planos em 90 dias, 6 acompanhamentos) não foi importado.

## Aviso sobre o backup do código
O código do backup (`MV.tar.gz`) é mais antigo que o SIGSS em produção em ao menos um módulo: o risco de saúde bucal em uso (edição 3, colunas `rsbu_cs_*`, `rsbu_co_biofilme_*`) não existe nos JSPs/classes do backup, que só trazem a edição anterior. Por isso os rótulos das respostas dessa edição só podem ser conferidos na tela do SIGSS em produção; as regras de pontuação foram deduzidas e validadas contra os dados. Outros módulos podem ter o mesmo descompasso; o oráculo confiável é sempre o banco.

## Veículos e viagens — feitos
`/transporte` (menu Atendimento > Regulação > Veículos e viagens): cadastro de veículo (placa, modelo, ano, lugares, terceirizado, ativo) e viagem (veículo, saída, destino, retorno, km, passageiros e acompanhante, com limite de lugares), migração 0052. Os 13 veículos e 9 viagens antigos não foram importados (sem uso nos últimos 90 dias).

## Serviço social e PPDC: sem uso
`tb_atendimento_social`, `tb_estudo_social`, `tb_enc_social`, `tb_parecer_social`, `tb_agendamento_social` e `tb_atividade_coletiva_social` têm **0 linhas**; `tb_ppdc_cadastro` tem 5, nenhuma no último ano. Não há dado nem rotina a preservar; portar só se a secretaria passar a usar.

## Convênios — feito
`/convenios` (menu Cadastros): nome, código ANS, restrito, uso hospitalar, ativo; migração 0053. Os 10 convênios do SIGSS foram importados (9 após juntar o SISREG duplicado). Cotas, ouvidoria, serviço social e PPDC seguem fora por não terem dados nem uso.

## Prioridade pelo uso real (medido no banco do SIGSS em 12/12/2026)

| Função | Registros | Últimos 90 dias | Situação no sistema novo |
|---|---|---|---|
| Acolhimento/Triagem de enfermagem (agendamento e atendimento de triagem) | 249.625 agendamentos, 247.064 triagens | alto | triagem existe no prontuário; faltam as telas de agendamento e de atendimento de triagem |
| Transferência de agenda | 30.324 | — | coberto (Transferir na agenda) |
| Lista de Espera (encaminhamentos) | 3.852 (3.144 agendados, 262 aguardando, 219 finalizados) | 175 | lacuna: a Regulação importada vem de `tb_regulacao`, não de `tb_lista_espera` |
| SISVAN | 19 | — | lacuna, uso mínimo |
| Acolhimento P.A., Declaração de Nascido Vivo, Plano Terapêutico Individual, Siscan (exames), Totem, Tele Orientação, licenças da vigilância sanitária, vacinas de animais, agendamento em grupo, transferência de exames | 0 | 0 | sem uso: não portados |

### Acolhimento/Triagem (migration 0055)
Fluxo do SIGSS: a recepção registra a **chegada** (`tb_agendamento_triagem_enfe`) e a enfermagem faz o **atendimento de triagem** (`tb_triagem_enfermagem`). No novo: `/triagem` registra chegada, marca faltante e leva à triagem (medidas e risco); a Consulta Integrada mostra a fila depois da triagem. Importadas 35.191 de 35.193 chegadas dos últimos 365 dias (`scripts/legado/extrair-chegadas.py` + `scripts/migrar-chegadas.ts`, idempotente). Pendente: painel de chamado da triagem e relatório Acolhimento/Triagem.

### Lista de Espera (migration 0056)
`/lista-espera` (Atendimento › Agendamentos › Lista de Espera): filtros de protocolo, tipo, situação, CBO, usuário e datas; posição na lista por especialidade (gravidade e antiguidade); agendar, finalizar e excluir com motivo e justificativa; inclusão com os campos clínicos do SIGSS (motivo de referência, justificativa, sintomas, resultados de provas, CID, data provável). Importados 3.648 de 3.648 registros do SIGSS, com contagem por situação igual à do banco antigo (agendado 3.147, finalizado 219, aguardando 282). Impressão (`/imprimir/lista-espera`) e interações (0058) estão portadas. **Agendamento automático e regulação APAC/AIH a partir da lista: sem uso no SIGSS, não portados.** Evidência no banco de produção (12/12/2026, somente leitura):
- Agendamento automático de exames: a flag `def_cliente.clie_is_agen_exam_auto` está `f` (e nunca foi `t` na auditoria `def_cliente_aud`); o campo `lies_obs_agendam_auto` está vazio nos 3.852 registros; só existem 21 itens de exame (`EXA`) na lista em toda a história.
- Regulação a partir da lista: das 2.392 linhas de `tb_regulacao`, só 1 tem vínculo com `tb_lista_espera` (a regulação vem das requisições de exame e de encaminhamento); `is_insert_regu_auto_aih = f`, `is_utl_integracao_apac = f` e `is_utl_integracao_apac_2020 = f`. A inserção automática de encaminhamento/exame na regulação está ligada (`is_insert_regu_auto_enc/exa = t`), mas só 2 encaminhamentos chegaram à regulação.
- O modelo de agendamento do convênio de consultas contratadas (tabelas `tb_agco_*`, módulo externo) não tem dado em `tb_agco_cont` e `tb_agco_flcr` (0 linhas).
Se a prefeitura ligar essas opções no futuro, o servidor do SIGSS que as executa não está no backup e teria de ser reespecificado com o setor de regulação.

### Consulta Integrada: reclassificar risco e Confirmação de Entrada
- `/integrada/reclassificar/[id]` reproduz a tela do SIGSS (paciente, profissional, cinco classes, Reclassificar/Fechar). Só reclassifica quem já foi triado hoje na unidade, grava nova triagem com o risco e deixa o rastro em auditoria (risco anterior e novo).
- Confirmação de Entrada (estoque): `tb_estoque_entrada_confirmacao` tem 0 registros em produção. Não portada; o pedido entre unidades já baixa e dá entrada no atendimento do pedido.
- Botão Chamar (migration 0057): grava o consultório da chamada, reaproveita o último local do profissional e alimenta o `/painel` com primeiro nome e inicial do sobrenome (decisão de privacidade: a TV da sala de espera não mostra o nome completo; o SIGSS mostra).
- Pendente na Consulta Integrada: filtro de especialidade, mostrar faltantes/cancelados e impressão de prontuário.

### Agenda de consulta: Imp. FAAs
`/imprimir/faa?ids=a,b,c` imprime a Ficha de Atendimento Ambulatorial (paciente, profissional, horário, quadros de medidas, queixa/anamnese, exame físico, CID, conduta, assinatura), uma folha por paciente, na ordem escolhida. A grade da agenda aceita marcar várias linhas; as ações de situação (Chegou?, Desmarcar, Faltante) continuam valendo para uma linha. O MDC do SIGSS é o menu de modelos de impressão (FAA individual, receituário comum/2 vias/especial, modelos em branco): a receita já imprime; os modelos em branco ficam pendentes.

### Curvas de crescimento: bloqueio de dados
O SIGSS monta o gráfico (peso, estatura e IMC por idade em meses, com as curvas de -3 a +3 desvios) pelo serviço `antropometria/carregaZScorePadrao`. As tabelas de referência não estão no banco (`tb_puericultura_medicao` tem 0 linhas e nenhuma tabela traz as colunas de escore) e o código que as serve está compilado. Portar exige as tabelas oficiais de referência de crescimento da OMS (0 a 19 anos); não foram digitadas de memória para não gerar curva clínica errada. Pendente de decisão: baixar as tabelas públicas da OMS.

### Consulta Integrada: faltantes
A opção "Mostrar faltantes" lista quem registrou chegada na triagem e foi marcado como faltante no dia.

### Curvas de crescimento (portadas)
`/pacientes/[id]/curvas` (peso, estatura e IMC por idade em meses) com as curvas de -3 a +3 desvios e as medidas da triagem do paciente, escore Z e classificação. Dados: tabelas oficiais de z-score da OMS (Child Growth Standards 0-5 anos e Growth Reference 2007 5-19 anos, baixadas de who.int com autorização do usuário em 12/12/2026), convertidas por `scripts/gerar-curvas-oms.py` em `src/data/oms-curvas.json`. Até 60 meses vale o padrão 0-5 anos; depois a referência 5-19; o peso por idade só existe até 120 meses (limite da própria OMS). Sexo diferente de M/F usa a curva masculina e avisa na tela. Botão "Curvas de crescimento" na agenda de consulta.

### Interações (portadas)
`/pacientes/[id]/interacoes`: histórico com protocolo (aaaammddhhmmss + 3 dígitos), tipo (Consulta, Exame, Lista de espera) e observação; gravação exige `cidadao:escrever`. Botão "Interações" na agenda e link na Lista de Espera (vincula ao item). Tabela `interacao_usuario` (0058). No SIGSS há só 4 registros em toda a história; os dados antigos não foram importados.

### Consulta Integrada: especialidade
Filtro "Especialidade (CBO)": o CBO vem do profissional da consulta agendada do paciente no dia (agenda ativa na unidade). Paciente sem consulta agendada aparece só em "Todas".

### Relatório de prontuário (impressão)
`/imprimir/prontuario/[cidadaoId]`: como no SIGSS, pede justificativa e registra a impressão no histórico (`audit_log`, entidade `prontuario_impressao`); a folha só abre com o protocolo da impressão do próprio usuário (válido por 15 min) e traz os atendimentos finalizados em ordem cronológica, sem rascunhos. A justificativa não vai na URL. Link "Prontuário" na Consulta Integrada.

### Lista de Espera: impressão
Botão "Imprimir" na Lista de Espera abre `/imprimir/lista-espera` com os mesmos filtros (posição, gravidade, situação); exige `regulacao:ler` e a leitura é auditada.

### Triagem: relatório por período
`/triagem/relatorio` (link "Relatório" em Acolhimento/Triagem): por dia, chegadas, triados, aguardando, faltantes e saídas; espera média e maior da chegada até a primeira triagem; classificação de risco dos triados. Máximo de 92 dias. Só contagens, sem nome de paciente.

### Triagem: chamar e painel
Botão "Chamar" (local/sala preenchido com o da última chamada) para quem aguarda triagem; `/painel-triagem` (TV, atualiza a cada 5 s, nome e inicial do sobrenome). `chamada_atendimento` ganhou `etapa` (0059): CONSULTA (painel `/painel`) e TRIAGEM ficam separados. Exige `fila:chamar` para chamar e `fila:ver` para o painel.

### Agenda: MDC (mapa diário de consultas)
Menu "MDC" na agenda (com profissional escolhido) abre `/imprimir/mdc` com os horários do profissional no dia e na janela de horário da tela: Modelo 1 (com coluna de assinatura), Modelo 2 (sem), Modelo 3 (com endereço do paciente) e Em branco (só os horários, sem dados de paciente). Exige `agenda:ler`; leitura auditada. No SIGSS o relatório é gerado no servidor (`mdc/imprimirMDC`, não há o código no backup): o leiaute aqui segue os nomes e parâmetros do menu e do JS.

### Unificação de cadastros (portada)
Uso real no SIGSS: 1.519 pacientes unificados desde 2018 (2.121 linhas de histórico nos últimos 90 dias, até 03/12/2026) e 579 desunificações. `/pacientes/unificar` (menu Cadastros › Unificação de código, só quem tem `cidadao:excluir`, ou seja, ADMIN): escolhe destino e duplicado (CPF, CNS, nome ou id), mostra a prévia com a contagem por tabela e confirma com motivo. Numa transação, move para o destino os registros de todas as tabelas com FK para `cidadao` (descobertas no catálogo, hoje 31; tabela nova entra sozinha), copia CPF/CNS que faltarem no destino e inativa o duplicado (exclusão lógica). `unificacao_cidadao` (0060) guarda os ids movidos: "Desfazer" devolve só eles e reativa o duplicado, sem tocar no que o destino ganhou depois. Conflito de unicidade (duas gestações ativas, duas internações em aberto) cancela tudo com mensagem. O histórico antigo do SIGSS (36.877 linhas em `tb_historico_unificacao`) não foi importado nem reaplicado. No SIGSS os cadastros duplicados unificados seguem com status ATIVO (317 só bloqueados), e a migração de cidadãos só deduplica por CPF/CNS; portanto duplicados sem documento em comum podem ter vindo para cá como cadastros separados e devem ser unificados nesta tela. Reaplicar o histórico antigo (origem → destino por CPF/CNS/nome) fica como decisão pendente.

### Procedimentos Coletivos / Atividades coletivas (portado)
Uso real no SIGSS: 16.479 ações, 148 mil participações, 7.851 registros de PSE; 2.379 ações só em 2026. `/atividades-coletivas` (menu ACS › Procedimentos Coletivos): lista por período e procedimento com resumo; cadastro (data não futura, procedimento SIGTAP existente, responsável e apoio, quantidade, CBO, faixa de idade, agravos, PSE com INEP e turno); tela da atividade com participantes nominais (peso, altura, avaliação alterada, cessou fumo, abandonou grupo, sessão), remoção e exclusão lógica. Gravar exige `prontuario:escrever` e ver exige `prontuario:ler`; só da unidade do operador; tudo auditado. Tabelas `atividade_coletiva` e `atividade_coletiva_participante` (0061).
Importação (`scripts/legado/extrair-atividades-coletivas.py` e `scripts/migrar-atividades-coletivas.ts`, idempotente por `legado_chave`): 12.836 de 16.280 ações e 84.050 participações no banco de implantação. Ficaram de fora 3.048 ações cujo profissional (31 CNS distintos) ainda não existe em `usuario` e 396 de uma unidade (CNES 2440466) que não está em `estabelecimento`; rodar o importador de novo depois de cadastrá-los as traz. 4 participantes sem cadastro de cidadão. Nos 4.537 registros de PSE, os campos de prática e público viram `marcadores` (ex.: `pratica_saude_bucal`).
Pendente: inclusão no BPA a partir desta tabela. A ficha do e-SUS está na seção abaixo.

### Fila de senhas: emissão serializada
`emitirSenha` inseria com `max+1` e tentava de novo na colisão, no máximo 5 vezes; com muitas emissões simultâneas a mais azarada esgotava as tentativas e o operador via "tente novamente" (visto uma vez na suíte completa e reproduzido em teste com 150 emissões simultâneas). Agora a emissão roda em transação com `pg_advisory_xact_lock` por unidade, dia e prioridade; o índice único continua como garantia.

### Plano odontológico: histórico completo
O módulo (plano, procedimentos por dente/face, odontograma) já existia, mas só tinha o último ano (4.670 planos). O SIGSS tem 42.878 planos ativos, 1,37 milhão de linhas de odontograma e 241 mil procedimentos do plano. Extrator versionado em `scripts/legado/extrair-odonto-planos.py` (somente leitura, sem recorte de data; antes o extrator não estava no repositório). Reimportado no banco de implantação com os importadores existentes: de 4.670 para 17.167 planos, 117.756 procedimentos e 69.450 dentes com achado. Restam de fora 160.378 linhas de procedimento cujo profissional (login do SIGSS) ainda não existe em `usuario`, 7 sem paciente cadastrado e dentes de planos não importados. Cadastrar os profissionais e rodar de novo os dois importadores completa o histórico (idempotente). Planos em andamento antigos (2.096 sem data de fim) dependem disso.

### Profissionais sem login e histórico de unificações (autorizado pelo usuário)
**Profissionais do histórico.** Atividades coletivas e planos odontológicos citam profissionais que nunca tiveram login no SIGSS. `scripts/migrar-profissionais-sem-login.ts` cadastrou 36 (por CNS válido) como **inativos, sem acesso** (`ativo=false`, `senha_hash` inválido que nunca confere, nenhuma linha em `acesso`, login `legado-<cns>`), só para vincular o histórico; reativar ou dar perfil é decisão do administrador. Os importadores odontológicos agora usam o profissional do plano (CNS) quando o atendimento não tem login. Resultado no banco de implantação: atividades coletivas 15.884 de 16.280 (as 396 restantes são da unidade CNES 2440466, que não está cadastrada) e 140.138 participações; planos odontológicos 42.797 ativos (SIGSS: 42.878), 278.134 procedimentos e dentes dos planos. A importação anterior tinha gravado 4.670 planos com o profissional do atendimento; os planos reimportados os duplicavam (mesmo paciente, unidade, data e procedimentos), e essas 4.670 cópias antigas foram marcadas como excluídas (exclusão lógica, reversível).
**Unificações.** `scripts/legado/extrair-unificacoes.py` + `scripts/migrar-unificacoes.ts` (prévia por padrão; `--aplicar` grava) reaplicam o histórico pela mesma função auditada e reversível da tela: dos 1.516 pares não desfeitos do SIGSS, 469 já estavam deduplicados pela importação, 165 foram unificados (641 registros movidos; 1 recusado por registros incompatíveis), 90 ficaram de fora por ambiguidade e 791 por não haver cadastro correspondente aqui. Casamento por CPF/CNS e, na falta, por nome + nascimento (+ mãe). Cada unificação fica em "Unificação de código" com motivo "Histórico do SIGSS" e pode ser desfeita. As 579 desunificações do SIGSS foram respeitadas (pares desfeitos não são reaplicados).

### Recepção de serviços (módulo ATBA do SIGSS) — portado
Uso real no SIGSS (só contagem): cerca de 57 mil solicitações por ano e 245 mil atendidas desde 2018, em filas de Procedimentos, Raio X, Vacinas, Ultrassom, Mamografia e procedimentos do hospital. Era a maior área ainda sem equivalente. Fonte: `atbaRecepcao`, `atbaFila`, `atbaRecepcaoChamado` e `atbaChamado` (JSP/JS) e as tabelas `tb_atba_*` (só estrutura e ligações; dados ficam para a fase de importação). O servidor Java não está no backup: as transições foram reconstruídas do JS e das descrições do histórico (SOLICITADO, AGENDADO, ALTERADO, CHEGADA_PACIENTE, CHEGADA_CANCELADA, REALIZADO, PACIENTE_EVADIDO).
- `/recepcao` (menu Atendimento › Recepção): lista por data da solicitação ou do agendamento, tipo de fila, fila e situação, com resumo; ações por linha: agendar/reagendar, chegou, chamar (com local), atendido, cancelar chegada, evadiu, encerrar (com motivo), excluir (só antes de atender) e histórico. Nova solicitação por paciente (nome, CNS ou CPF), fila e procedimento SIGTAP; com data e hora já nasce agendada.
- `/recepcao/[id]`: histórico completo (data, hora, evento) e observações livres.
- `/recepcao/filas` (Cadastro de Fila, exige `usuario:gerir`): nome único por unidade, tipo (consulta, procedimento, vacina, geral), cor, ativa e procedimentos SIGTAP atendidos (vazio = qualquer).
- `/painel-recepcao`: painel de TV, atualiza a cada 5 s, só nome e inicial do sobrenome e o local.
Regras no servidor: fila precisa estar ativa e ser da unidade; procedimento tem de pertencer à fila e existir no SIGTAP; data de agendamento não anterior a hoje e data e hora juntas; o mesmo paciente não tem duas solicitações abertas na mesma fila e procedimento (travado sob concorrência); transições atômicas (dois atendentes não passam um por cima do outro); só quem chegou é chamado; fila com solicitação aberta não se exclui. Permissões reaproveitam as existentes (`agenda:ler/escrever`, `fila:chamar/ver`). Tabelas `recepcao_fila`, `recepcao_solicitacao`, `recepcao_historico` (0062); 5 testes em `tests/recepcao.test.ts`.
Pendente: o campo "Interação" (4 usos no último ano), os botões APAC e CMCE da tela original, o aviso por voz do painel (`textToSpeech`).

Relatório da Recepção: `/imprimir/recepcao` (botão Imprimir da tela), com os mesmos filtros e totais por situação.

### Auditoria por uso: áreas conferidas sem lacuna relevante
Maiores tabelas do SIGSS confrontadas com o sistema novo (só estrutura e ligações; dados ficam para a fase de importação):
- **Prescrição hospitalar** (`tb_hosp_prescricao_medica` 384 mil, `_realizada` 347 mil) e **evolução de enfermagem** (145 mil): já existem (`prescricao_item`, `administracao`, evolução).
- **Frequência/posologia** (`tb_esit_frequencia` 120 mil): a receita já tem Via, Frequência e Duração (0050). O catálogo `tb_frequencia` está vazio no backup, então não há o que medir; segue como texto da posologia.
- **Encaminhamento** (`tb_requerimento_encaminhamento`, ~20 mil/ano): já existe.
- **Laudo de exame** (`tb_laudo_exam`, 91 mil, 11 mil/ano, todos em texto, sem imagem nem DICOM): coberto pelo resultado em texto do exame; o SIGSS ainda guarda um segundo profissional assinante, que não existe aqui.
- **Plano odontológico**, **Procedimentos Coletivos**, **Unificação** e **Recepção (ATBA)**: portados nas seções acima.

**Recepção → produção (BPA).** No SIGSS, 207 mil dos 1,79 milhão de procedimentos realizados (12%) apontam para a Recepção (`tb_procedimentos_realizados.abre_idp`). Aqui, "Atendido" numa solicitação com procedimento grava a produção ambulatorial (origem `RECEPCAO`, chave `RECEPCAO:<id>`, uma só vez) em nome do profissional executor, escolhido entre os profissionais ativos da unidade (padrão: quem registra), com CNS e CBO dele. Executor inativo ou de fora da unidade recusa a conclusão e a mudança de situação é desfeita (mesma transação). Sem procedimento na solicitação não há produção.

### Ficha de Atividade Coletiva do e-SUS (exportação)
Leiaute conferido no IDL público (`ficha_atividade_coletiva.thrift`, repositório laboratoriobridge/esusaps-integracao, baixado com autorização do usuário) e no exemplo oficial de "Avaliação/procedimento coletivo". `src/lib/integracoes/esus/atividade-coletiva.ts` (esquema, validação, serialização e DadoTransporte tipo 6) e `gerarLoteAtividadeColetiva` em `src/server/esus.ts`; tela e download em `/faturamento/esus/atividades-coletivas` (exige `faturamento:gerar`).
- Uma ficha por atividade, tipo 6 (avaliação/procedimento coletivo), com procedimento SIGTAP, responsável e apoio (CNS + CBO), participantes nominais (CPF, ou CNS com justificativa configurada; nascimento, sexo, peso, altura, avaliação alterada, cessou fumo, abandonou grupo), turno e INEP do PSE e o setor do PSE (educação ou saúde).
- O cadastro ganhou **público-alvo** (domínio 1–17, igual ao do SIGSS e ao exemplo oficial) e **setor do PSE**, migração 0063, porque a ficha exige. Sem eles, ou sem CNS/CBO do responsável, a atividade vira pendência e não sai. Participante sem CPF válido (ou CNS sem justificativa configurada) fica fora da lista nominal, mas conta no total.
- Total de participantes pode ser maior que a lista nominal (como no exemplo oficial). Temas para saúde e práticas em saúde **não são enviados**: são opcionais e o domínio do SIGSS (16 e 13 itens) não bate com o oficial (códigos até 21 e 30), então não se inventa valor.
- **Validado no PEC de treinamento (12/12/2026): 71 de 71 fichas aceitas** (UBS 7743246: 1; Hospital 9013555: 70; novembro/2026). A primeira tentativa foi recusada (HTTP 400): o PEC exige `turno`, ao menos um participante nominal e `praticasEmSaude`, e só aceita `procedimento` com a prática "Outro procedimento coletivo" (30) (regras lidas em `AtividadeColetivaSaudeInputValidator`, PEC 5.6.8). Correção: turno e práticas/temas vêm de `pse.turno` e `pse.marcadores`, o mesmo formato do SIGSS, então as atividades importadas já trazem esses dados; `derivarDeMarcadores` converte os marcadores do SIGSS para os códigos do PEC (temas e práticas compartilham o domínio 1–34; público 1–17; setor do PSE). O cadastro novo captura turno, práticas e temas. Sem prática, público-alvo ou participante nominal válido a atividade vira pendência (nada é inventado).

### Atividade coletiva → produção ambulatorial e voz nos painéis
- Registrar uma atividade coletiva gera a produção `COLETIVA:<id>` (origem `COLETIVA`, sem paciente) em nome do responsável, com a quantidade e o CBO da atividade, na mesma transação. O instrumento (BPA-C ou e-SUS/PAB) sai do financiamento SIGTAP do procedimento, como nas demais produções. Excluir a atividade exclui a produção; se ela já foi enviada em lote, a exclusão é recusada.
- Os três painéis (senha, recepção e triagem) usam `PainelVivo`: atualizam a cada 5 s sem recarregar a página e, com o botão "Ligar voz", falam só as chamadas novas (Web Speech, pt-BR), como o `textToSpeech` do SIGSS. A voz depende de o navegador permitir áudio após um clique; verificado no Chrome: o botão liga/desliga, a atualização não recarrega a página e há voz pt-BR; **o áudio de uma chamada nova ainda não foi ouvido**.
- Atividades coletivas antigas importadas não têm produção gerada (a importação é outra fase).

- Recepção, campo "Interação": no SIGSS é uma anotação com data e hora no histórico da solicitação (`atbaRecepcao.js`, `openDialogInteracao`, tabela `abhi`). Equivale à anotação do histórico (`anotar`) que já existe; não é função faltante.

- Recepção, botões APAC e CMCE: no `atbaRecepcao.js` só aparecem quando `def_cliente.is_utl_integracao_apac` (APAC) ou `is_utl_integracao_cmce` com `exibeBotaoRecepcaoCMCE` (CMCE) estão ligados. Em produção (12/12/2026, somente leitura) os dois estão `f`, e `is_utl_integracao_cmce` e `integ_encam_sigss_cmce` nunca foram `t` na auditoria. Os botões ficam ocultos para os usuários: **não são função em uso, não portados**. Se a prefeitura ligar a integração, o servidor do SIGSS que a executa não está no backup.

### Vacinação: aprazamento (migration 0064)
No SIPNI cada dose pode ter data de aprazamento (`plin_dt_aprazamento`: 4.263 das 99.077 doses ativas; 2.091 marcadas como aprazada). O sistema novo não tinha: agora o registro da vacina tem "Próxima dose (aprazamento)" (validada no servidor: precisa ser depois da aplicação), a carteira do paciente mostra a data e `/relatorios` lista as **doses aprazadas** com data até o fim do período, destacando as atrasadas e omitindo quem já tomou dose posterior do mesmo imunobiológico (`relatorioVacinasAprazadas`). Não importado: a data de aprazamento das doses antigas (o importador de vacinas só traz o último ano e não carrega esse campo; é tarefa da fase de importação). Regras do calendário vacinal do SI-PNI (`tb_pni_regra_vacinal`, 1.199 linhas) não foram portadas: o SIPNI foi substituído pela RNDS e o sistema novo envia a dose à RNDS.

### Agenda de consulta: urgência, demanda imediata, encaixe, observação e motivo do cancelamento (migration 0065)
Conferência da tela `agendamentoConsultaNovo.jsp` com o uso real do SIGSS (1.045.738 agendamentos ativos): urgência em 257.595 (25%), demanda imediata em 22.047, "excedeu a vaga" (encaixe) em 8.713, observação em 973, motivo de cancelamento em 6.031 dos 46.662 cancelados/desmarcados. O sistema novo guardava só situação, chegada e risco. Agora o agendamento tem `urgencia`, `demandaImediata`, `encaixe`, `observacao` e `motivoCancelamento`; o formulário de marcar tem os campos, a grade mostra os marcadores (U, DI, E, ✎), "Encaixe em horário ocupado" agenda além da vaga (só em horário já ocupado, sem repetir o paciente, e o horário regular continua único no banco) e Desmarcar aceita o motivo (3 a 120 caracteres). Transferir um encaixe para outro horário o torna agendamento regular.
**Sem uso no SIGSS, não portados:** sobras de agenda (`agco_is_sobra` = 0), justificativa de novo agendamento de faltante (0), guia autenticada (0), agendamento automático (0), plano de saúde na consulta (0), interconsulta (0), faltante automático (0). Convênio: só 2 convênios distintos em ~1 milhão de consultas. Sem uso comprovado (12/12/2026): QUALICIS (`tcst_id`/`tcms_id` em 0 agendamentos), remover do faturamento (`desfaturar`: 0 casos na auditoria em que a competência de apresentação foi apagada; só 3 atendidos sem competência) e reenvio de mensagem (0 agendamentos avisados e 0 com retorno de webservice; depende de gateway de SMS/e-mail). Ainda não conferidos: filtros avançados de busca (ordenar por até 5 critérios, faixa de idade/nascimento).

### Agenda Integrada e Consulta Integrada: complementos
- **Agenda Integrada** (`atendimentoConsultaAgendaIntegrada`/`agendaIntegrada.jsp`): nova rota `/agenda/vagas` (menu Agendamentos › Agenda Integrada) com as vagas de consulta de todas as unidades por profissional e dia (horários, ocupados, livres), filtros de unidade, CBO, período (até 92 dias) e "Somente com vagas". Só contagens, sem dado de paciente; exige `agenda:ler`. Encaixe não conta como ocupação; horário no passado não conta como vaga livre. Filtros de convênio, valor e "somente com cotas" não foram portados (convênio: só 2 distintos no SIGSS; cotas automatizadas: 0 geradas).
- **Consulta Integrada**: ganhou a coluna **Obs.** (observação do agendamento do dia), a marca **U** de urgência marcada ao agendar e a opção **Mostrar canc./desm.**, que lista os agendamentos do dia cancelados ou desmarcados com o motivo (leitura auditada). Antes só havia a opção de faltantes.

### Estoque: entrada com documento fiscal e prescritor na dispensação (migrations 0066 e 0067)
Conferência de Cadastros › Estoque e Movimentação Estoque com o uso real do SIGSS:
- **Entrada de estoque** (49.151 entradas ativas): 7.854 por compra, 29.268 por pedido on-line, 11.498 por transferência, 258 retorno, 202 doação, 70 permuta. Em 7.972 há nota fiscal, em 4.752 processo licitatório e em 8.126 fonte do recurso. O sistema novo só guardava produto, lote, validade e quantidade. Agora a entrada tem **tipo** (compra, doação, retorno, permuta, empréstimo, devolução de empréstimo, início de estoque) e **documento** (nota fiscal número, série, data e valor, fornecedor, empenho, processo licitatório, fonte do recurso), gravados na movimentação e vistos na lista. Como no SIGSS (`tees_is_exige_nota`), só **compra** exige nota fiscal e fornecedor; a data da nota não pode ser futura. Entradas sem tipo (pedidos entre unidades, importações) continuam valendo.
- **Dispensação**: 100% das 241.135 saídas da farmácia do SIGSS têm o prescritor (`prsa`). Agora a dispensação aceita o **prescritor** (profissional ativo) e o exige para **medicamento controlado**; o prescritor aparece no relatório de controlados. A origem da receita não foi portada: 290.498 de 290.500 saídas têm o mesmo valor (SUS).
- **Sem uso no SIGSS, não portados:** inventário (`tb_inventario`/`tb_inventario_itens` 0 linhas; o acerto por contagem já existe em `/estoque/balanco`), endereço de estoque (`tb_estoque_endereco` 0), etiquetas de identificação (1) e confirmação de entrada (0). Os acertos (26.055) são cobertos pelo balanço; as saídas por transferência (pedidos on-line e automáticas) pelo módulo de pedidos entre unidades.
- **Ainda não conferidos no estoque:** cadastros de apoio de produto (classe/subclasse, fabricante, posologia, RENAME, apresentação) e cotas de produtos por unidade (1 registro).

### Laboratório: resultado por parâmetro (modelo de laudo, migration 0068)
Conferência do laboratório com o uso real do SIGSS: **545.664 exames com resultado** (118.884 só em 2026), guardados **por parâmetro** (3.106.782 linhas): cada exame tem um modelo de laudo (`tb_lab_laudo_linhas_padrao`: parâmetros, ordem, identação, unidade, negrito) e valores de referência por faixa de idade (em dias) e sexo (`tb_lab_laudo_linha_vlr_ref_pad`, com limites "mín;máx" que alimentam o alerta). O sistema novo guardava um único resultado em texto.
- Novo: `lab_modelo_linha`, `lab_modelo_referencia` e `exame_lab_linha`. `lancarResultadoEstruturado` recebe só (ordem, valor) por parâmetro digitável; o servidor copia campo, unidade e referência do modelo para a idade e o sexo do paciente (o sexo vence a faixa "ambos"), marca **alterado** quando o valor numérico está fora dos limites e monta o texto-resumo do resultado. Exige coleta, ao menos um parâmetro e é imutável depois de liberado, como o resultado em texto. A liberação continua gerando a produção do laboratório.
- Tela `/laboratorio`: exame coletado que tem modelo mostra "Lançar resultado (n parâmetros)" com uma linha por parâmetro, unidade e referência do paciente; sem modelo, segue o campo único. O laudo impresso (`/imprimir/laudo/[id]`) lista os parâmetros com destaque (*) no alterado.
- Catálogo importável: `scripts/legado/extrair-lab-modelo.py` + `scripts/migrar-lab-modelo.ts` (idempotente; sem `--aplicar` só simula). Importado na base de implantação: 96 procedimentos, 190 linhas e 353 referências (260 com limite numérico; as qualitativas, como "NÃO REAGENTE", não marcam alterado).
- **Não portado:** as fórmulas de valor padrão (`lblp_formula_vp`: 0 linhas usam), o campo "exame normal/alterado" manual do SIGSS (`lbrs_is_normal`: nenhum exame alterado em toda a história, o campo nunca foi usado), certificado e confirmação do resultado em duas etapas (`lbrs_confirmado`) e o histórico dos 3,1 milhões de resultados antigos (fase de importação). Laudo de imagem (`tb_laudo_exam`, DICOM) segue coberto só pelo resultado em texto.

### Internação: campos do laudo de AIH e responsável (migration 0069)
Conferência da internação (9.761 internações, 9.544 altas) com o uso real do SIGSS. Já existiam: mapa de leitos, internar, transferência de leito e de médico responsável, alta com tipo de saída do SIH, prescrição e administração (387 mil e 350 mil registros no SIGSS), evolução de enfermagem (152 mil), requerimento de exame (pela solicitação de laboratório) e o laudo de AIH.
- **Novo:** o laudo de AIH oficial pede quatro textos que o SIGSS guarda separados (`hoin_sint_clinicos`, `hoin_just_internacao`, `hoin_res_diagnostico`, `hoin_diag_inicial`; cerca de 45 internações usam), antes reduzidos a uma única observação. Agora a internação tem **sinais e sintomas**, **condições que justificam a internação**, **resultados de provas diagnósticas** e **diagnóstico inicial** (até 1.000/200 caracteres, validados no servidor), e o laudo impresso traz cada um. Também o **responsável** pelo paciente (`isen_resp`: 1.978 internações com responsável diferente do paciente), escolhido por nome, CNS ou CPF e validado como cidadão ativo.
- **Sem uso no SIGSS, não portados:** despesas e equipe da internação e cirurgia hospitalar (0 registros), dados de parto e nascimento (gestação, tipo de parto, nascidos vivos e óbitos neonatais: 0 internações), número de declaração de óbito e de autorização de guia (0), evolução médica no cadastro da internação (0; a evolução vem do prontuário) e dieta (4 cadastros). Os itens da internação (9.815) são movimentações de leito, cobertas pelo histórico de transferência.
- **Lote de AIH:** o contador do layout tem 3 dígitos, então um lote leva no máximo 999 AIH (`MAX_AIH_LOTE`), em ordem de alta; o excedente sai no lote de número 2, 3... (antes, com mais de 999 altas no período, todas viravam pendência por estouro do contador). A resposta traz `totalNoPeriodo` e `lotes`.

### Vigilância sanitária: estabelecimentos e visitas (migration 0070)
Conferência de Vigilância em Saúde com o uso real do SIGSS: **1.172 estabelecimentos fiscalizados** (984 PJ, 188 PF, `tb_visa_contribuinte`), **5.483 visitas de agentes** (415 em 2026, 359 em 2025; 5.073 realizadas e 377 agendadas), com 7.948 procedimentos (01.02, financiamento 07, BPA-C: inspeção de estabelecimentos, serviços de alimentação etc.), agentes por visita e número de processo em quase todas. O sistema novo só tinha a notificação epidemiológica. Licenças emitidas: 0 (`tb_visa_emissao_licencas`), então emissão e renovação de licença não foram portadas.
- Novo: `/vigilancia/sanitaria` (menu Vigilância em Saúde): cadastro do estabelecimento (PF/PJ, nome ou razão, nome fantasia, CNPJ/CPF validados, proprietário, contador, alvará, inscrição municipal, área, CNAEs, contato, endereço), busca por nome, fantasia ou documento, registro de visita (realizada com procedimentos, ou agendada), conclusão da visita agendada e cancelamento. Visita realizada exige ao menos um procedimento SIGTAP existente e data não futura; agentes devem ser usuários ativos; documento é único entre os ativos. Cada procedimento gera a **produção** do agente que o executou (`VISA:<item>`, origem VISA, entra no BPA-C pelo financiamento do procedimento). Permissões: leitura `vigilancia:ler`, escrita `vigilancia:notificar`.
- Importação preparada, **não executada** (fase de dados): `scripts/legado/extrair-visa.py` e `scripts/migrar-visa.ts` (idempotente; simulação: 1.164 novos, 8 documentos repetidos, 9 inválidos que entram sem documento e com o original na observação). As 5.483 visitas antigas ainda não têm extrator.
- **Não portado:** emissão e renovação de licenças (0 registros), imagens e assinatura da visita (8.003 imagens no SIGSS; o sistema não guarda anexos de visita), região sanitária e tipo de estabelecimento (cadastros de apoio, não conferidos) e a vigilância ambiental animal (`tb_vias_animal`: sem dados) e a Declaração de Nascido Vivo (0).

### Notificação de agravos (SINAN): investigação e semana epidemiológica (migration 0071); transporte e TFD
Conferência com o uso real do SIGSS: `tb_sinan` tem 3.803 notificações ativas (656 em 2025, 213 em 2026). Campos usados: **caso investigado** (821 casos, 21%), **data da investigação** (831), **semana epidemiológica** (calculada em 3.802). Pouco ou nada usados: resultado da investigação (6), classificação final (5), evolução e encerramento (4), exames IgM/NS1/PCR (0), óbito (0), local de ocorrência (0), ocupação (0).
- **Novo:** a notificação ganhou `investigado`, `dataInvestigacao` e `resultadoInvestigacao` (`registrarInvestigacao`: data entre o início dos sintomas e hoje, resultado opcional até 1.000 caracteres, correção permitida e auditada) e o formulário "Registrar investigação" na lista de `/vigilancia`. A **semana epidemiológica** (domingo a sábado; SE 1 contém 4 de janeiro; `src/lib/domain/semana-epi.ts`, testada na virada de ano e em ano de 53 semanas) aparece na lista e na ficha impressa, para a notificação e para os primeiros sintomas. A ficha traz a investigação quando houver.
- **Não portado (sem uso):** resultados de exames específicos do caso, óbito, internação, vistoria do domicílio (2 casos), local de ocorrência e ocupação.
- **Transporte:** conferido; `/transporte` cobre veículo, viagem, motorista, km de saída e retorno e passageiros com acompanhante. Uso real no SIGSS: 13 veículos, 9 agendamentos de viagem, 8 passageiros. Faltam só a hora de retorno e clonar viagem. Abastecimento e manutenção de veículo: 0 registros; **TFD** (laudo, tratamento, roteiro, trechos): 0 registros; não portados.

### Relatórios: o que o SIGSS realmente emite (histórico de geração, 12/12/2026)
`tb_relatorio_historico` registra 2,2 milhões de execuções (960 mil visualizações e 518 mil gerações de relatório geral, mais as de documentos clínicos). Pelo nome do arquivo gerado (`tb_arquivos`) dá para contar o que é emitido. Mais usados no último ano e o que o sistema novo tem:
- **Já existiam:** lista de evolução de enfermagem (50 mil), requisição de exames (21 mil), laudo de exame (19 mil), receita (87 mil), atestado (23 mil), encaminhamento (20 mil), FAA e MDC, livro de psicotrópicos e termos de abertura/encerramento, guia de transferência de estoque.
- **Novo (migration 0072 e outros):**
  - **Laudo de APAC** (`laudoAPAC` 6 mil no último ano; `tb_atco_apac` 13.966 laudos, 4.648 no último ano): `laudo_apac` com procedimento principal e até 5 secundários (SIGTAP, com quantidade), três CIDs e justificativa; emitido no prontuário (`Laudo para solicitação de APAC`) e impresso em `/imprimir/laudo-apac/[id]`. Regras no servidor: procedimentos existentes na SIGTAP, sem repetição, quantidade de 1 a 9999, CID válido, atendimento do mesmo paciente. A autorização e o faturamento da APAC seguem fora (instrumento próprio).
  - **Consumo médio mensal** (3,8 mil no último ano): `/relatorios` ganhou a tabela por produto com dispensado, transferido, média por mês, saldo válido e cobertura em meses (janelas de 1, 3, 6 ou 12 meses).
  - **Cartão de identificação do usuário** (`UsuariosCartoes`, 2,3 mil no último ano): `/imprimir/cartao/[id]` em tamanho de cartão (85,6 × 54 mm), com link na ficha do paciente; leitura auditada.
- **Ainda não portados:** `demaisOrientacoes` (4,5 mil; conteúdo não identificável sem o modelo do relatório), fichas de citopatológico e de exames CISA (1,4 mil e 2 mil), relatórios sintéticos e analíticos de consultas por unidade/profissional (`sintComp...`, `analiticoPor...`), ficha de notificação de conclusão do SINAN (311) e FAM (8,4 mil; não identificado). Os modelos dos relatórios são compilados no servidor e não estão no backup.

### Avisos do paciente
No SIGSS, ao escolher o paciente no agendamento (e em várias outras telas) o componente de busca mostra **avisos** (`configAvisos`: PPDC, lista de espera, vacina, alergia, citopatológico, risco cardiovascular, consumo alimentar, histórico antropométrico). O cálculo roda no servidor e não está no backup; reproduzi o que cada aviso significa com os dados que o sistema novo tem: `avisosDoPaciente` (`src/server/avisos.ts`).
- **Lista de espera:** quem aguarda na lista (encaminhamento, exame ou alta complexidade), com data e protocolo. **Vacina:** dose aprazada já vencida e sem dose posterior do mesmo imunobiológico (usa o aprazamento da migration 0064). **Citopatológico:** mulher de 25 a 64 anos sem coleta nem exame citopatológico (SIGTAP 0201020033, 0203010019, 0203010086) nos últimos 3 anos, em produção ou em exames. **Medidas:** sem peso e altura registrados ou os últimos com mais de 1 ano.
- Aparecem no alto da ficha do paciente e ao final da mensagem de "Agendado" na agenda. Exigem `prontuario:ler`. Ressalva: avisam com base no que este sistema registrou; paciente sem histórico importado pode receber aviso de "sem registro".
- **Não portados:** alergia (`tb_isen_alergia` e `tb_alergia`: 0 registros), PPDC (5 cadastros), risco cardiovascular (7 registros) e consumo alimentar (10.075 fichas no SIGSS; o sistema novo não tem a ficha, só os marcadores do e-SUS).

### Marcadores de Consumo Alimentar (ficha e-SUS; migration 0073)
Conferência da ficha `tb_ficha_consumo_alimentar`: **10.075 fichas** no SIGSS (8.375 só em 2026), quase todas do questionário de 2 anos ou mais. O sistema novo não tinha a ficha. Leiaute, perguntas e códigos lidos das classes Thrift do PEC 5.6.8 instalado (`pec-ledi-thrift`, `FichaConsumoAlimentarThrift`), sem baixar nada.
- **Cadastro** (`consumo_alimentar`, `registrarConsumoAlimentar`): a faixa etária vem da idade em meses na data da ficha (menor de 6 meses, 6 a 23 meses, 2 anos ou mais); todas as perguntas da faixa são obrigatórias e as subperguntas só se respondem quando a de origem é "Sim" (como o PEC exige); uma ficha por paciente por dia. Formulário no prontuário com as perguntas da faixa do paciente, subperguntas condicionais, e lista das fichas anteriores. Os códigos internos são a posição do enum (0 = Sim, 1 = Não, 2 = Não sabe: os mesmos que o SIGSS guarda).
- **Exportação e-SUS** (`gerarLoteConsumoAlimentar`, `/faturamento/esus/consumo-alimentar`): ficha tipo 12, **validada no PEC de treinamento: 60 de 60 aceitas** (15 CBOs × 4 combinações de faixa, com e sem subperguntas e com "Não sabe"). Regras aprendidas do PEC: todos os campos de resposta têm **valores enviados diferentes da posição do enum** (ex.: "Sim" = 1, pergunta de refeições = 12; tabela em `PERGUNTA_ENVIADA`); só uma lista de 106 CBOs é aceita nesta ficha (`CBO_CONSUMO_ALIMENTAR`; os demais viram pendência); e o CNS do profissional precisa constar no CNES do PEC.
- **Correção nos três geradores e-SUS de ficha (visita, atividade coletiva, consumo alimentar):** o instante do atendimento era meio-dia de Brasília; para registros de hoje feitos antes do meio-dia o PEC recusava como "no futuro". Agora é `horaAtendimento`: meio-dia, mas nunca depois de agora.
- Não importado (fase de dados): as 10.075 fichas antigas. Os avisos do paciente (consumo alimentar) podem usar esta ficha no futuro.

### Relatório de consultas (Relatórios › Consultas)
Pelo histórico de geração do SIGSS, os relatórios de consultas (`sinteticoPorUnidade`, `sinteticoPorProfissional`, `sinteticoProfissionalDia`, `sintCompConsultaAtendimento`, `sintCompConsultaRealizadas`, `analiticoPorPrestador`, `analiticoPorUnidade` e outros) somam alguns milhares de emissões por ano. A tela `relatorioConsulta.jsp` é um relatório parametrizado (período, profissional, especialidade, situação, sexo, idade, demanda imediata, primeira consulta/retorno, risco, endereço, convênio...), sintético ou analítico; o gerador compilado no servidor não está no backup. O sistema novo só tinha total e por profissional.
- Novo: `/relatorios/consultas` (`relatorioConsultasAgenda`, link em `/relatorios`): filtros por período (até 366 dias), profissional, especialidade (CBO do profissional), situação (agendado, chegou, consultado, faltante, cancelado/desmarcado), sexo, idade em anos, urgência, demanda imediata e encaixe (estes três vêm do agendamento, migration 0065); **sintético** agrupado por profissional, especialidade, dia, situação, sexo ou faixa etária, com a contagem por situação e os totais; **analítico** opcional com a lista de agendamentos (até 500, com paciente, hora, profissional, situação, marcas e motivo do cancelamento). Exige `prontuario:ler` porque o analítico traz nomes; leitura auditada.
- **Não portados (sem dado ou sem uso medido):** primeira consulta, reconsulta, retorno e interconsulta (`agco_is_reconsulta` 1 e `agco_is_interconsulta` 0 em um milhão de consultas; o sistema novo não tem esses marcadores), convênio (2 distintos), classificação de risco protocolada, equipe/microárea, filtro de endereço, QUALICIS, "acumulado anual" e apresentação por competência de faturamento. O relatório conta agendamentos, não atendimentos finalizados do prontuário (esses seguem no total de `/relatorios`).

### Equipes: membros e INE nas fichas do e-SUS (migration 0074)
Conferência de Cadastros › CNES com o uso real do SIGSS: 12 equipes ativas (14 INE), **242 vínculos de profissional com equipe** (69 ativos; 149 profissionais distintos), cada um com microárea (67 de 69) e data de entrada, e 28 microáreas cadastradas (`tb_micro_area_psf`). O sistema novo só guardava a equipe (INE e nome), sem tela para cadastrá-la e sem membros.
- **Novo** em `/territorio`: cadastro de equipe (INE de 10 dígitos e nome), **membros** com profissional (ativo e com acesso à unidade), microárea (2 dígitos), "equipe mínima" e data de entrada (nunca futura); encerramento com data de saída (entre a entrada e hoje); reentrada permitida; um vínculo ativo por profissional e equipe; auditoria. `equipe_membro`.
- **INE nas fichas:** `inePorProfissional` informa o INE da equipe ativa do profissional (a de entrada mais antiga quando há mais de uma) e os seis geradores e-SUS (atendimento individual e odontológico, cadastro individual e domiciliar, visita, atividade coletiva e consumo alimentar) passam a colocá-lo no cabeçalho. É o INE que atribui a produção à equipe nos indicadores. **Validado no PEC de treinamento:** com o INE real de uma equipe (0001633031) as fichas foram aceitas (4 de 4); com um INE inexistente, recusadas (`IneDadoSerializado possui um valor inválido ... importando o CNES atualizado`). **Atenção:** um INE digitado errado trava as fichas do profissional; confira com o CNES ao cadastrar.
- **Não portado:** cadastro separado de microáreas (a microárea é um campo de 2 dígitos no membro e no domicílio), tipo de equipe e população assistida (`equi_popula_assist_*`), habilitações do CNES/SIGTAP (355 registros) e a ligação equipe ↔ área. O ajuste de imóvel (8.348) é coberto pelo cadastro de domicílio.
- **Importação:** as 12 equipes já estão na base de implantação; os 242 vínculos antigos ainda não (fase de dados). Enquanto não houver vínculo ativo, o cabeçalho segue sem INE, como antes.

### Etnia indígena (migration 0075)
O sistema novo recusava o BPA-I de paciente indígena ("etnia ainda não capturada") e a AIH enviava `ETNIA_INDIGENA` fixo em `0000`. No SIGSS há 27 pessoas com raça/cor indígena e 26 delas têm etnia (`tb_etnia`: 405 etnias, código de 4 dígitos).
- **Novo:** catálogo `etnia` (405 etnias importadas por `scripts/legado/extrair-etnias.py` + `scripts/migrar-etnias.ts`, idempotente, nos dois bancos) e `cidadao.etnia`. O cadastro (criar e atualizar contato) valida: código de 4 caracteres, existente no catálogo, e **só para raça/cor indígena** (ao trocar a raça/cor para outra, a etnia é limpa). Campo "Etnia" no formulário de contato da ficha do paciente.
- **BPA-I:** indígena sem etnia vira problema ("paciente indígena sem etnia cadastrada"); com etnia, o código vai na linha. **AIH:** indígena (raça/cor 05) sem etnia vira pendência; com etnia, o código vai na posição 491 do registro (testado).
- **Importação (fase de dados):** a etnia dos 26 pacientes indígenas antigos ainda não foi importada; até lá esses pacientes ficam como problema no BPA-I.

### Catálogos CID-10 e CIAP-2: busca e nome do diagnóstico (migration 0076)
O sistema novo só validava o formato do CID (letra e dígitos): sem nome do diagnóstico e sem busca. O SIGSS tem `tb_cid` (14.256: 2.047 categorias de 3 caracteres e 12.209 subcategorias de 4) e `tb_ciap` (726, com o CID correspondente), com autocompletar em todo atendimento.
- **Novo:** tabelas `cid10` e `ciap2`, importadas por `scripts/legado/extrair-cid-ciap.py` + `scripts/migrar-cid-ciap.ts` (idempotente, nos dois bancos; 14.256 CIDs e 726 CIAPs). `buscarCid` e `buscarCiap` (código por prefixo, com ou sem ponto, ou trecho da descrição; até 20, categorias antes das subcategorias; curingas escapados) atrás das rotas `/api/cid` e `/api/ciap` (exigem sessão e leitura de prontuário; devolvem só código e descrição).
- **Autocompletar em todos os formulários, sem editá-los um a um:** o componente `AutocompletarDiagnostico` (no `Shell`) dá sugestões a qualquer campo de texto cujo nome comece com `cid` (cid10, cidPrincipal, cidSecundario, cidCausa...) ou seja `ciap`, a partir de 2 caracteres, com `datalist`; o valor inserido é o código com ponto (`J18.9`).
- **Nome do diagnóstico nas impressões:** laudo de APAC, laudo de AIH e ficha de notificação passam a trazer a descrição ao lado do código (`descricoesCid`).
- **Não feito (decisão):** validar o CID digitado contra o catálogo (código ausente continua aceito pelo formato, para não travar o histórico importado nem códigos novos) e as restrições do SIGSS por CID (`idade_minima/maxima`, `cid_gestante`, `estadiavel`: sem medida de uso).
- **Limite:** a rota de API depende do cookie de sessão e não foi exercitada de ponta a ponta no navegador nesta sessão; os testes cobrem a busca no servidor e o `build` compila as rotas.

### Triagem: protocolo de classificação de risco (migration 0077)
Das 247.064 triagens do SIGSS, **150.266 (61%) escolhem um protocolo** (`pman_id`, fluxograma por queixa de apresentação, `tb_protcol_manchester`: 52 protocolos com os discriminadores de cada cor) e 149.441 guardam os sintomas/discriminadores (`trie_pman_sintomas`). A triagem do sistema novo só guardava a cor final.
- **Novo:** catálogo `protocolo_risco` (52 protocolos, discriminadores por cor: vermelho, laranja, amarelo, verde e azul; importado por `scripts/legado/extrair-protocolos-risco.py` + `scripts/migrar-protocolos-risco.ts`, idempotente, nos dois bancos). A triagem ganhou `protocoloCodigo` e `sintomas` (discriminadores separados por ` # `). No formulário de medidas da ficha do paciente: escolhe-se o protocolo, marcam-se os discriminadores (agrupados por cor) e a **cor mais grave marcada vira a sugestão de risco** (o enfermeiro pode alterar; a sugestão nunca rebaixa uma cor mais grave já escolhida).
- Regras no servidor: protocolo existente; discriminador só se pertencer ao protocolo; discriminador exige protocolo; repetição não duplica; sem protocolo a triagem segue valendo; continua exigindo ao menos uma medida.
- **Tempo-alvo por cor** (`clri_tempo`: emergência 0, muito urgente 10, urgente 60, pouco urgente 120, normal 240 min): a Consulta Integrada destaca em vermelho o tempo de espera de quem passou do alvo (com o alvo no detalhe). `TEMPO_ALVO_MIN`; `filaDoDia` aceita o relógio como parâmetro, para teste.
- **Tipo da glicemia** (migration 0078; SIGSS guarda glicemia capilar e prandial separadas, 6.171 e 11.549): a triagem ganhou `glicemiaTipo` (0 jejum, 1 pós-prandial, 2 pré-prandial, 3 não especificado, os valores do e-SUS lidos do PEC), que exige a glicemia. O e-SUS passa a **enviar a glicemia capilar** nas fichas de atendimento individual quando há tipo (antes nunca ia); **validado no PEC de treinamento** com os quatro tipos. Registros antigos sem tipo seguem sem ir.
- **Cálculo automático de risco por faixa de valores** (`flcr_valor_min/max`, 2.064 linhas): sem uso, nenhuma linha tem cálculo ligado (conferência de 13/12/2026, ver "Itens antes listados como não portados"); não será portado. O sistema sugere a cor pelos discriminadores marcados.

### Produto: classe e concentração (migration 0079)
Conferência dos cadastros de apoio do produto com o uso real do SIGSS (`tb_produtos`: 3.423 produtos, 2.298 ativos): **todos têm grupo** (medicamento 835, material médico 505, odontológico 409, escritório 397, limpeza 238 e outros), **60% têm concentração** (2.059), 786 são medicamentos e 26 estão na RENAME; **fabricante não é usado (0)**, estoque mínimo quase não (1 flag, 5 quantidades) e a curva ABC é calculada. O sistema novo guardava só nome, unidade, controle e CATMAT.
- **Novo:** catálogo `produto_classe` (30 classes ativas, `medicamento` sim/não; `scripts/legado/extrair-classes-produto.py` + `scripts/migrar-classes-produto.ts`, idempotente, nos dois bancos), `produto.classeCodigo` e `produto.concentracao`. O cadastro valida a classe no catálogo e a concentração (até 60 caracteres); o formulário de produto tem os dois campos; a tabela de saldo mostra concentração e classe e **filtra por classe** (`saldo(..., { classeCodigo })`).
- **Sem uso medido, não portados:** posologia padronizada (`tb_posologias_medicamentos`, 810 frases: nenhum vínculo com receita, `tb_pome_mere` = 0; o texto livre da receita cobre), fabricante (0 produtos), apresentação como cadastro separado (a `unidade` do produto cobre: 25 apresentações como CAIXA, COMPRIMIDO, FRASCO), RENAME (26), estoque mínimo/ideal (5 produtos), curva ABC e preço de custo (2.123 com custo médio; o sistema novo não faz custeio).
- **Importação (fase de dados):** os 3.423 produtos antigos ainda não receberam classe e concentração; hoje a base de implantação tem 230 produtos importados.

### Agenda: filtros avançados; Estoque: tipos de acerto
- **Agenda de consulta, filtros avançados** (`agendamentoConsultaNovo.jsp`: filtrar idade, data de nascimento e "Ordenar(1º a 5º)"): a agenda do dia ganhou **idade mínima e máxima** (anos completos no dia da agenda, inclusivas), **sexo** e **ordenação** por hora (padrão), nome, profissional, situação ou classificação de risco (empate pela hora e pelo nome). Parâmetro inválido é ignorado. `src/lib/domain/agenda-filtros.ts`, testado nas fronteiras de aniversário. **Não portado:** ordenar por até 5 critérios encadeados (uma ordem por vez, com desempate fixo) e filtro por faixa de data de nascimento (equivale ao filtro de idade).
- **Estoque, tipos de acerto** (`tb_estoque_acerto`: diminuir 15.084, aumentar 6.007, iniciar estoque 1.556, vencida 994, **estorno de controlado 754**, **ajustar validade 476**, **alterar nome do lote 370**, perda 335, **devolução 291**, remanejamento 99): o acerto por contagem já cobria diminuir, aumentar, vencida, perda e início; **novos** os motivos **devolução** e **estorno de controlado** (só em produto controlado, só aumenta o saldo e exige justificativa de ao menos 5 caracteres, como rastro da Portaria 344), e **`corrigirLote`** para ajustar validade e/ou nome do lote sem mexer na quantidade (recusa mudança nula e colisão com outro lote do mesmo produto; motivo obrigatório; auditoria com o valor anterior). Tela em `/estoque`.
- **Tipos de entrada e de saída de estoque como cadastro:** o sistema novo tem lista fixa (entrada: 7 tipos; saída: dispensação e transferência por pedido), que cobre 99,9% do uso medido (saídas: farmácia 241.135, transferências 41 mil, saída automática 8.341); os 18 tipos do SIGSS incluem empréstimo, adiantamento e integrações externas que não têm registro de uso relevante.

### CNES: cadastros de apoio (conferência de uso)
Tabelas `tb_*_cnes` do SIGSS: atividades 4, serviços 26, serviço especializado **0**, especialidades 155, convênios 1, gestores 2, mantenedoras 1, hierarquia 10, fluxo de clientela 3, atividade do profissional 2.852 (vínculo profissional × atividade CNES, já coberto por CBO e equipe/INE no sistema novo). São tabelas de domínio do cadastro oficial do CNES com 1 a 26 linhas, sem tela de uso diário medida; o sistema novo guarda CNES, CBO e INE do que os envios exigem. Habilitações não existem como tabela no banco antigo. **Não portados** (sem uso medido); reavaliar só se a fase de dados mostrar dependência.

### Importação para a base de implantação (13/12/2026, autorizada pelo usuário; só leitura no SIGSS)
Todos os importadores são idempotentes (reexecução não duplica, confirmada) e rodam em simulação sem `--aplicar`. Aplicado em `saude_migrado`:
- **Vigilância sanitária:** 1.164 estabelecimentos novos (`migrar-visa.ts`); 8 documentos repetidos no arquivo (vale o primeiro) e 9 inválidos entram sem documento, com o original na observação.
- **Produtos:** classe e concentração em 204 dos 231 produtos (`migrar-produtos-classe.ts`; casamento por nome normalizado). 27 produtos sem correspondência no cadastro antigo; o catálogo antigo tem 3.423 produtos, dos quais só os com movimentação de estoque existem na base nova (não criei os demais: a unidade não é confiável).
- **Etnia indígena do cidadão:** 10 aplicadas (`migrar-etnia-cidadao.ts`); 17 cadastros constam com etnia no SIGSS, mas a raça/cor deles não é indígena, então **não foram alterados** (regra do cadastro: etnia só com raça indígena). Conferir com a secretaria.
- **Membros de equipe:** 64 de 69 (`migrar-equipe-membros.ts`; INE e CNS do profissional); 5 sem usuário correspondente por CNS.
- **Risco bucal:** formulário agrupado nos quatro blocos do SIGSS (gerais, autocuidado, odontológicas, socioeconômicas, conforme os prefixos das colunas). Os **textos das opções de resposta não constam no backup e não foram achados em fonte pública**; o formulário pede os pontos (0 a 3) e avisa para conferir com a ficha impressa. Não inventei rótulos.
- **Visitas da vigilância sanitária:** 5.369 visitas importadas com 6.541 itens (`extrair-visa-visitas.py`, `migrar-visa-visitas.ts`). Todas são do CNES 2440466 ("Vigilância Sanitária Municipal Chapadão do Céu", nome conferido no SIGSS), que o usuário autorizou cadastrar na base de implantação (tipo VIGILANCIA). 998 itens de visita ficaram de fora por não haver executor identificável pelo CNS; sem geração de produção (é histórico).
- **Aprazamentos de vacina:** 543 de 564 aplicados (`migrar-aprazamentos.ts`; casamento por paciente, unidade, imunobiológico, lote e data da aplicação, só quando há uma única dose correspondente). 21 sem dose correspondente na base nova (o histórico importado cobre desde 01/12/2025 e algumas doses ficaram fora por lote ou dado incompleto). Nenhum caso ambíguo.
- **Consumo alimentar:** 9.816 fichas importadas de 10.075 (`migrar-consumo-alimentar.ts`; faixa pela idade na data da ficha; respostas do bloco do SIGSS, que já usa o domínio do PEC). Ficaram de fora: 238 repetidas no mesmo paciente e dia (vale a primeira), 16 sem paciente correspondente e 5 cujas respostas não passam na validação do PEC (não completei nada). Por faixa: 83 menores de 6 meses, 168 de 6 a 23 meses, 9.565 de 2 anos ou mais. Não reenviei ao PEC: o lote para o PEC de treinamento (`/faturamento/esus/consumo-alimentar`) gera a partir dessas fichas quando você quiser.
- **Laboratório (13/12/2026, autorizado):** exames com as linhas estruturadas do laudo (`extrair-exames-lab.py`, `migrar-exames-lab.ts`, idempotente; valida por paciente, unidade, procedimento e dia do pedido). Base de implantação: **430.775 exames e 2.163.048 linhas por parâmetro** (de 2018 a 2026; banco em 1,1 GB). No último ano, 58.788 exames que já existiam receberam as linhas e 52.318 foram criados; de 2018 a 2025 entram só exames com resultado. `alterado` fica nulo nas linhas importadas (o SIGSS não guarda a decisão; a referência é texto livre). **Não entraram:** cerca de 113 mil exames cujo solicitante não tem usuário com o mesmo CNS na base (profissionais antigos que não foram migrados; não criei usuário), cerca de 12 mil com procedimento fora da SIGTAP carregada, e as repetições de paciente, unidade, procedimento e dia. Das 2,26 milhões de linhas com valor no SIGSS, as não importadas pertencem a esses exames.

### Número do prontuário por unidade (migration 0080) e histórico de vacinas
- **Lacuna achada na revisão:** o SIGSS guarda o número do prontuário de cada paciente por unidade (`tb_isen_info_prontuario`, ex. "46397-0"; 6.568 registros, 256 criados nos últimos 3 meses, 6.364 só no hospital) e a recepção localiza o paciente por ele. O sistema novo só tinha o número da família. **Feito:** tabela `prontuario_numero` (um por paciente e unidade, sem repetir na unidade), `definirNumeroProntuario` (troca, recusa número de outro paciente, audita o anterior), busca de paciente por esse número na unidade do usuário, e o campo na ficha do paciente. Importados 6.506 de 6.568 (`migrar-prontuarios.ts`); fora: 36 números já usados por outro paciente na mesma unidade, 15 de unidade inexistente, 7 pacientes com mais de um número na unidade (vale o primeiro) e 4 sem paciente correspondente.
- **Histórico de vacinas:** a base só tinha o último ano (13.498). Importadas mais 83.352 doses antigas (`extrair-vacinas.py` + `migrar-vacinas.ts`, que ganhou `--aplicar`; o código de dose vem de `pdos_dose` do SIGSS): total 96.850 doses, desde 1959. Os aprazamentos importados cobrem só as doses de 01/12/2025 em diante (os de doses antigas já passaram).
- **Planos de saúde (419 no cadastro):** sem uso no SIGSS (0 vínculos em pacientes, agendamentos e cadastro socioeconômico); não portado.
- **Laboratório, segunda passada (autorizada):** cadastrei como **inativos e sem acesso** 88 profissionais antigos que aparecem como solicitantes de exame (`extrair-solicitantes-lab.py` + `migrar-profissionais-sem-login.ts`; sem perfil, sem login válido) e repeti a importação. Base de implantação: **542.358 exames e 2.877.923 linhas por parâmetro** (2018 a 2026; banco em 1,3 GB). Ficaram de fora cerca de 12 mil exames sem solicitante identificável pelo CNS, cerca de 14 mil com procedimento fora da SIGTAP carregada (códigos que saíram da tabela) e as repetições de paciente, unidade, procedimento e dia.

### Vacinação: catálogos e seleção no registro (migration 0081)
- **Lacuna achada na revisão:** o registro de dose pedia ao vacinador digitar de memória os códigos de imunobiológico, dose, fabricante, estratégia, grupo, local e via. No SIGSS tudo isso é escolhido de catálogos (`tb_pni_*`: 104 imunobiológicos, 82 doses, 15 estratégias, 108 grupos, 24 locais, 70 vias, 55 fabricantes e 1.394 lotes distintos).
- **Feito:** tabelas `pni_*` e importação idempotente (`extrair-pni-catalogos.py`, `migrar-pni-catalogos.ts`); o formulário de dose usa listas, e o campo de lote sugere os lotes ativos e dentro da validade do imunobiológico escolhido e **preenche validade e fabricante**; o servidor (`conferirCodigos`) recusa código fora do catálogo, mas só quando o catálogo está carregado. Os códigos das 96.850 doses já gravadas existem todos nos catálogos.
- **Regras vacinais (migration 0082):** `pni_faixa_etaria` (127), `pni_regra` (1.191) e `pni_incompatibilidade` (96) importadas (`extrair-pni-regras.py`, `migrar-pni-regras.ts`). No registro da dose (`src/lib/domain/regras-vacinais.ts`): **aprazamento automático** quando a regra define dias e dose seguintes (e o vacinador não informou a data), e **avisos que não bloqueiam** para dose não prevista, idade fora da faixa, intervalo menor que o mínimo desde a dose anterior do mesmo imunobiológico e incompatibilidade dentro do intervalo. Só avisa porque o SIGSS grava o `tipo` da regra (E, A, S) sem que o backup mostre quais bloqueiam; vacinar por motivo clínico fora da regra não pode ser impedido sem essa informação. A estratégia da regra não entra na conferência (ficaria com falsos avisos). Interpretação do intervalo: o mínimo vale para a dose que está sendo aplicada, contado da dose anterior do mesmo imunobiológico (conferido nas regras da tríplice bacteriana, em que a D3 tem mínimo e nenhum aprazamento).

### Varredura do menu do SIGSS contra o código novo (13/12/2026)
Das 413 telas ativas do menu antigo, 326 não têm o nome da tela no código novo (muitas são o mesmo recurso com outro nome). Medi o uso real das tabelas dos itens de menor correspondência; **sem uso**, não portados: feriados e recessos (`tb_feriados` 0), vigilância ambiental e animais (espécies, raças, pelagens, porte, adoção: 0), SISCAN (laudos e exames 0; só 2 a 11 linhas de domínio), totem (0), ouvidoria (1), processos judiciais (`tb_ordem_judicial` 4), dietas hospitalares (4), aposentos (2), veneno ACE (2) e prestadores de laboratório (35 nomes). Com uso mas já cobertos de outra forma: rubrica de unificação (88; as unificações foram aplicadas), calendário vacinal (3).

### Agenda: marcador "Especializada" (migration 0083)
- **Lacuna achada na conferência da Consulta Rápida:** o SIGSS marca o agendamento como Especializada (`agco_is_especializada`: 37.395 dos 143.854 agendamentos do último ano, 26%, em unidades de todo tipo; ligado ao CBO do profissional e à configuração da agenda, não digitado pelo atendente) e usa isso para o procedimento padrão (`proc_agco_especializada` = 0301010072). O sistema novo só distinguia pelo tipo da unidade. **Feito:** `agenda_horario.especializada`, caixa "Atendimento especializado" ao gerar horários, marca **E** na grade da agenda e, ao finalizar o atendimento sem procedimento escolhido, médico em agenda especializada fora do hospital recebe 0301010072. **Não coberto por teste de ponta a ponta:** a leitura do marcador na finalização do atendimento (testei a regra pura e a gravação do marcador).
- **Não usados no SIGSS (0 nos 143.854 do último ano):** "Retorno?" e "Primeira consulta?". "Odonto?" (9.779) deriva do CBO do cirurgião-dentista (apcn_is_odonto), que o sistema novo já distingue pelo CBO.

### Agenda: ficha e número da consulta (migration 0084)
- **Lacuna achada ao comparar as colunas de `tb_agendamento_consulta` com o que o sistema novo guarda:** o SIGSS mostra a **Ficha** (`agco_num_ficha`, primeira coluna da grade de atendimento; ordem do agendamento na agenda do profissional no dia, até 55 por dia) e tem o **número da consulta** (`agco_numero`, sequencial único, com "Busca por: Número da Consulta"). **Feito:** `agendamento.ficha` (calculada ao agendar, sem contar cancelados) e `agendamento.numero` (identidade única; nos agendamentos já existentes recebe número em sequência), coluna **Ficha** na grade (o número da consulta aparece ao passar o mouse), e o campo **Nº da consulta** nos filtros da agenda, que leva ao dia do agendamento (só na unidade do usuário). Agendamentos anteriores à migração ficam sem ficha; não reproduzi a numeração do SIGSS (a numeração antiga não é importada).
- **Conferido sem lacuna:** das 66 colunas, as preenchidas em mais de 1% dos agendamentos (idade, competência, classificação de risco, urgência, especializada, odonto, cancelado, faltante, observação, demanda imediata) já têm equivalente; `agco_is_bloqueado` (0,3%), `agco_obs` e `agco_is_observacao` (0%) não têm uso relevante.

### Receita: tipo e vias (migration 0085)
- **Lacuna achada ao conferir `tb_receituario_atendimentos`:** o SIGSS guarda o **tipo da receita** (`reat_tipr_codigo`, 88% das receitas do último ano: comum 106.879, especial 15.053, controle especial 3.600, 2 vias 1.287, antimicrobiano 79, formulário amarela 10, outro 1). O impresso era um só para todos. **Feito:** `receita.tipo` (os 7 tipos), campo "Tipo de receita" no formulário (automático: controle especial se algum item for de produto controlado, senão comum; a escolha explícita vale) e impresso em **2 vias** (retenção da farmácia e paciente) para 2 vias, formulário amarela, controle especial e antimicrobiano, com o quadro de identificação do comprador e do fornecedor nos três últimos. O quadro segue o que a regulamentação de controle especial e de antimicrobianos exige (comprador e fornecedor); o leiaute exato do SIGSS não consta no backup.
- **Não importado:** o importador de receitas ainda não carrega o tipo; as receitas já importadas ficam COMUM. Ao importar de verdade, mapear `reat_tipr_codigo` pelos códigos de `tb_tipo_receita`.
- **Conferidos sem lacuna:** atendimento (`tb_atendimento_consultas`, 42 colunas: sinais vitais, régua de dor, sintomas, glicemia já existem) e saída de estoque (100% origem SUS; 18 colunas, só data de entrega e observação além do que existe).

### Internação: número do prontuário (conferência de `tb_hosp_internacao`)
- Das 64 colunas da internação, a única preenchida em todas e sem equivalente era `pront_hospitalar` (1.535 de 1.537 iguais ao número do prontuário da unidade, já portado na migration 0080). **Feito:** a lista de internados mostra o número ao lado do nome, e o **prontuário do laudo da AIH** (campo `NU_PRONTUARIO` do arquivo SISAIH01) passa a ser opcional no formulário: em branco, o servidor usa o número do prontuário do paciente na unidade e recusa se não houver nenhum.
- Já cobertos: data e hora, caráter, especialidade do leito, motivo de saída, CID principal (99%), secundário (4,9%) e causas associadas (1,2%), médico responsável (93%).

### Laboratório: método do exame (migration 0086)
- **Lacuna achada em `tb_lab_exames_realizados`:** o **método** do exame (`lbrs_metodo`: 57 métodos, como AUTOMATIZADO, ENZIMATICO-TRINDER, SEDIMENTOSCOPIA; preenchido em 100% dos 122.277 exames realizados do último ano) sai no laudo do SIGSS e o sistema novo não guardava. **Feito:** `exame_lab.metodo`, campo "Método" nos dois formulários de resultado (texto livre e por parâmetro) e "Método: …" no laudo impresso. O importador de exames de laboratório passou a carregar o método (nos exames criados e nos já existentes sem método).
- **Já cobertos:** data e hora da realização, confirmação do resultado, observação (6,6%) e o campo "normal/alterado" manual (o SIGSS nunca o usou).
- **Não coberto:** lista fechada de métodos por exame (o SIGSS tem 57 valores livres no histórico, sem catálogo); o campo aceita texto.

### Pré-natal: consulta e histórico obstétrico (migration 0087)
- **Lacuna achada em `tb_prna_agco` e no formulário `esus/preNatal.jsp`:** o SIGSS registra, a cada consulta de pré-natal, **edema** (- + ++ +++), **altura uterina**, **batimento cardíaco fetal**, **movimentação fetal** e **vacinação em dia** (10.286 consultas desde 2024), e na gestação a **gravidez planejada**, o **tipo de gravidez** (única, gemelar, tripla ou mais, ignorada) e o histórico obstétrico completo (nascidos vivos e mortos, vivem, RN acima de 4.500 g, mortos na 1ª semana e depois dela, partos domiciliares, desfecho da última gestação há menos de 1 ano). O sistema novo guardava só DUM, risco, gestações prévias, partos, cesáreas e abortos.
- **Feito:** `gestacao` ganhou os campos de planejamento, tipo e histórico obstétrico (formulário "Registrar gestação", bloco recolhível "Histórico obstétrico completo"); nova tabela `gestacao_consulta` e formulário "Registrar consulta de pré-natal" em `/prenatal` (gestante ativa na unidade, data entre a DUM e hoje, BCF de 60 a 220 bpm, altura uterina de 1 a 60 cm, edema de 0 a 3, ao menos um dado). As consultas registradas **contam nos indicadores do painel** (consulta no 1º trimestre, 6 ou mais consultas), sem contar duas vezes o mesmo dia de um atendimento.
- **Não coberto:** idade gestacional por ultrassom (semanas, dias e data do exame: `prag_igultra_*`, `prag_dt_ultra`), peso e altura na consulta, risco por consulta, e o "histórico de gestações" e a "situação de saúde" do SIGSS. As consultas antigas do SIGSS (10 mil) ainda não foram importadas.

### Odontologia (sextante), atendimento (CIAP-2) e visitas do ACS (migrations 0088 e 0089)
- **Sextante nos procedimentos odontológicos:** `tb_procedimentos_odontologicos` (38.117 do último ano) guarda face (14%) e **sextante S1 a S6** (14%, periodontia); dente e sextante **nunca aparecem juntos** (0 casos). O plano de tratamento só tinha dente e face. **Feito:** `plano_odonto_procedimento.sextante` (S1 a S6, alternativa ao dente), campo no formulário do plano e na ficha. O indicador "gestante" do procedimento (5%) deriva da gestação ativa e não foi duplicado.
- **CIAP-2 como diagnóstico do atendimento:** `tb_hipotese_diagnostica` (237.682 hipóteses do último ano) registra CID em 49% e **CIAP em 30%**; o atendimento do sistema novo só aceitava CID-10 (o CIAP existia só na lista de problemas). **Feito:** `atendimento.ciaps` (até 5, formato letra e 2 dígitos, conferidos no catálogo CIAP-2 quando carregado; campo "CIAP-2" no formulário de atendimento, com autocompletar) e o lote do e-SUS passa a aceitar atendimento só com CIAP como problema/condição. **Validado no PEC de treinamento local: ficha com dois CIAP e sem CID aceita (1 de 1).** Sem nenhum dos dois, segue como pendência.
- **Não coberto:** a "situação" da hipótese (presumido, 26%) fica como o campo de situação já existente do diagnóstico; a descrição livre da hipótese (79%) equivale à avaliação do SOAP.
- **Conferido sem lacuna:** visitas domiciliares do agente comunitário (`tb_registro_visita_domiciliar`, 33.610 do último ano): todos os motivos (cadastramento, visita periódica, busca ativa, acompanhamentos), turno e desfecho já existem.

### Conferências sem lacuna (13/12/2026)
- **Registro de atividades do agente comunitário** (`tb_atv_acs` 11.535 e `tb_atv_acs_detalhe` 33.614 do último ano): data, hora de início e fim, higiene, conservação, risco de dengue, nova construção, visita compartilhada, motivos e a "conclusão da visita" (realizada, recusada, ausente = o desfecho) já existem na visita domiciliar. **Não portados** por serem recursos do aplicativo móvel do SIGSS: foto da assinatura (27%), localização por GPS (20%) e versão do aplicativo; os indicadores por pessoa da família (hipertenso, diabético, gestante: `acde_is_*`) ficaram em 0% nas colunas do último ano.
- **Entradas de estoque** (`tb_estoque_entrada` 7.557 do último ano): tipo, nota fiscal (19%), processo licitatório (12%), justificativa de retorno (1%) e o tipo de entrada do Hórus (95%, que é o do BNAFAR) já existem.

### Impressos de maior uso no SIGSS (varredura de `tb_relatorio_historico`, último ano)
- Ranking: lista de evolução de enfermagem 117.320, laudo de exame 60.276, requisição de exames não laboratoriais 43.765 e laboratoriais 24.743, encaminhamentos 21.200, atestado de afastamento 18.265 e de comparecimento 5.066, laudo de APAC 13.311, **FAM 17.597**, demais orientações 9.401, consumo médio mensal 7.767, cartão do usuário 4.858, **ficha de exames CISA 4.022**, **ficha de citopatológico 2.982**. Todos os da lista têm impresso no sistema novo, exceto os destacados.
- **Ficha de citopatológico (feito):** `/imprimir/citopatologico/[id]` (link na ficha de paciente do sexo feminino, para quem pode escrever no prontuário): Requisição de Exame Citopatológico do Colo do Útero no padrão do Ministério (SISCAN), com identificação da usuária, unidade e profissional preenchidos e anamnese (motivo do exame, DIU, gravidez, pílula, hormônio, radioterapia, sangramentos, última menstruação) e inspeção do colo em branco para marcar à mão. As tabelas `tb_siscan_*` do SIGSS têm 0 linhas, então a ficha lá também era impressa sem dados estruturados. **O leiaute exato do SIGSS não consta no backup**; segui o formulário padronizado do Ministério. Conferir com a unidade se bate com o impresso que ela usa.
- **FAM:** os nomes de arquivo mostram modelos de leiaute da ficha de atendimento (FAM5: 6.706 e FAM17: 2.044 no último ano; a unidade escolhe o modelo, como no menu "FAA - Tipo N" do SIGSS). O sistema novo imprime a FAA; **os leiautes FAM5 e FAM17 não estão no backup** e não foram reproduzidos.
- **Ficha de exames CISA (consórcio) e demais orientações:** não portadas (sem o leiaute e sem dados estruturados que as alimentem).

### Agenda: bloqueio de horários com motivo (migration 0090)
- **Lacuna achada em `tb_config_agenda_profi` (67.522 horários de nov/2026):** 13% têm as vagas zeradas com **motivo de bloqueio** (feriado 1.232, férias 846+582, recesso 711, "não atender neste dia" 720, reunião de equipe 277, confraternização 304...). O sistema novo não tinha como tirar horários de atendimento. **Feito:** `agenda_horario.bloqueado` e `motivoBloqueio`; **Bloquear horários** (de um profissional ou de toda a unidade, no dia inteiro ou numa faixa, motivo obrigatório; horário com paciente marcado **não** é bloqueado e é contado para o atendente remarcar) e **Liberar bloqueados**, na agenda do dia; horário bloqueado não aceita agendamento nem transferência (a mensagem traz o motivo) e não entra na conta de vagas da Agenda Integrada; auditado.
- **Não coberto:** mais de uma vaga por horário (2% dos horários, 1.390: 3, 4, 10, 99 vagas); o sistema novo tem um agendamento regular por horário e o **encaixe** cobre a sobra. Bloqueio parcial de vagas (`capr_vagas_bloqueio` em horário com várias vagas) também não existe por isso. Cadastro de feriados (`tb_feriados`) tem 0 linhas: o motivo "feriado" vem digitado no bloqueio.

### Itens antes listados como "não portados": medição de uso (13/12/2026)
- **Cálculo automático de risco por medidas** (`tb_fluxo_classifica_risco`, 2.064 linhas): **nenhuma** linha tem cálculo ligado (`flcr_is_calculo`) nem valores mínimo e máximo; a tabela só liga queixa (54) e perguntas ao risco, que é o protocolo de classificação já portado (`protocolo_risco`). Não há cálculo a preservar.
- **Reenvio de mensagem (SMS):** `tb_sms_mensagem` tem **0** linhas.
- **QUALICIS:** `tb_tipo_comsus` 6 tipos, subtipos **0** e **0** agendamentos com o tipo preenchido.
- **Cadastro separado de microáreas:** `tb_micro_area_psf` 28 linhas (9 no último ano); a microárea já é guardada no domicílio e no membro da equipe.
- **Interação do usuário:** `tb_interacao_usuario` 4 linhas, nenhuma no último ano.

### Agenda: agendamento entre unidades e cotas (migration 0091)
- **Lacuna achada em `tb_cotas_convenios` (3.509 cotas, 1.375 vigentes ou futuras, 10 convênios; a do SUS tem 54 vigentes: 39.305 consultas por mês, 8.425 usadas) e em `unsa_origem` do agendamento:** o SIGSS liga **246.121 agendamentos e 791.594 itens de exame** a cotas, e 1,1% dos agendamentos (1.559 no último ano) são **entre unidades** (a unidade de origem marca na agenda de outra: 7743246→2382512, 4486110→2382512, 9013555→2382512...). O sistema novo só marcava na própria unidade; a Agenda Integrada mostrava vagas de outras unidades sem permitir agendar.
- **Feito:** `agendamento.origemEstabelecimentoId` (a unidade que marcou); `agendar` aceita horário de **outra unidade** (só consulta) e registra a origem; **cotas de agenda** (`cota_agenda`: destino, origem opcional, profissional opcional, período, quantidade, "bloqueia"); o consumo é contado dos agendamentos não cancelados no período e destino (e na origem e profissional da cota); com a cota esgotada o agendamento **só avisa**, ou é **recusado** se a cota estiver marcada para bloquear; telas `/agenda/cotas` (criar, ativar/desativar, bloquear/só avisar, usadas e saldo; menu Agendamentos) e `/agenda/vagas/agendar` (link "Agendar" na Agenda Integrada: horários livres do profissional no dia, com a situação das cotas).
- **Por que "só avisa" por padrão:** o SIGSS mostra "críticas" de cota ao agendar, mas o servidor que decide se bloqueia não está no backup; quem quiser rigor marca a cota para bloquear.
- **Não coberto:** cotas de **exame** (791 mil itens ligados) e **valores em R$** (cota geral), geração automática de cotas (`tb_cota_gerada_auto`: 0 usos), agendamento de exame entre unidades, e as cotas antigas do SIGSS (não importadas; a importação real traz os 1.375 registros vigentes).

### Estoque: saídas por paciente e conferência do balanço (13/12/2026)
- **Relatório de saídas por paciente** (`saidaProdutosAnaliticoPac`: 1.488 impressões no último ano, o mais usado do estoque): as movimentações do período em `/estoque` já traziam produto, lote, quantidade, paciente e prescritor, mas sem filtro por paciente. **Feito:** campo "Paciente (nome, CNS ou CPF)" no filtro de movimentações (`movimentacoes(..., { cidadaoId })`); nome ambíguo ou inexistente avisa.
- **Balanço/inventário** (menu "Balanço de estoque"): `tb_inventario` e `tb_inventario_itens` têm **0** linhas; o SIGSS usou os acertos (`tb_estoque_acerto`, "iniciar estoque" 1.556, aumentar, diminuir), que o sistema novo cobre. Os outros relatórios de estoque têm uso baixo (guia de transferência 555, guia de saída 392, saída analítica 332, posição de estoque 77, lotes e validades 74, entrada por data 69).
- **Valor do estoque:** 95% dos lotes recentes têm custo (`lopd_valor`, 17.991 de 18.859) e 2.123 produtos têm custo médio; o sistema novo não guarda custo (só valor da nota fiscal na entrada), então os relatórios com valor (posição de estoque em R$) não existem. Uso baixo (77 impressões); fica como decisão da farmácia se custeio é necessário.

### Laboratório: criticidade do pedido (migration 0092)
- **Lacuna achada em `tb_exames_agendamento` (45.182 pedidos do último ano):** o pedido tem **criticidade** (`crit_id`: normal 44.659, **urgência 453**, **gestante 85**; `tb_crit_exame`), usada para priorizar a fila do laboratório. **Feito:** `exame_lab.criticidade` (NORMAL, GESTANTE, URGENCIA), campo "Criticidade" no pedido, fila com urgência e gestante primeiro e marca colorida na tela do laboratório; o importador carrega a criticidade (testado: 26 urgências e 10 gestantes no período).
- **Conferido sem lacuna:** os itens do pedido (`tb_itens_exames`): data e hora previstas, idade, competência e entrega já existem; o agendamento de exame com data própria é pouco usado (o cabeçalho só tem o marcador "laboratorial" e a criticidade preenchidos).

### Vacinação: turno, dose repetida e CID de indicação (migration 0093)
- **Lacuna achada em `tb_pni_lancamento_individual` (14.915 doses do último ano):** o SIGSS guarda o **turno** (`plin_turno`, 99%: 1 manhã 7.552, 2 tarde 7.151, 3 noite 49), a **dose repetida** (`plin_dose_repetida`, 497 = 3,3%) e o **CID de indicação** (`tcid_id`, 7,7%, para imunobiológicos especiais). **Feito:** `vacinacao.turno`, `doseRepetida` e `cid10Indicacao` (sem ponto, maiúsculo), campos no formulário de dose, validação no servidor, e o extrator e o importador de vacinas carregam os três.
- **Já cobertos:** imunobiológico, dose, lote, validade, estratégia, grupo de atendimento, local e via de aplicação (todos agora por catálogo), aprazamento e a condição de gestante (`condicaoMaternal`; 4,5%).
- **Não portados:** `plin_inadivertida` (0 usos), "atualiza caderneta" (1,2%, só marca o cartão impresso) e a regra aplicada (`prva_id`, derivada das regras vacinais já portadas).

### Cadastro do paciente: bloqueio e alergias (migration 0094)
- **Lacuna achada em `tb_info_saude_entidade_fisica`:** o SIGSS guarda o **bloqueio do cadastro** com tipo e observação (36.067 de 54.527 pacientes: cadastro incompleto 26.620, outro município 6.705, outros motivos 2.486, óbito 178, falta de documentação 65, absenteísmo 13) e as **alergias** (a medicamentos 29%, outras 13% e a alimentos 2% dos cadastros recentes; 22.646 pacientes com alguma). O sistema novo não guardava nenhum dos dois.
- **Feito:** `cidadao.bloqueioTipo` e `bloqueioObs` (os 6 tipos; observação obrigatória), `alergiaMedicamentos`, `alergiaAlimentos`, `alergiaOutros` (texto livre); formulários na ficha do paciente; **alerta** "Cadastro bloqueado (tipo): observação" e "Alergia a …" nos avisos da ficha e ao agendar (a recepção vê só o de bloqueio, que é dado de cadastro; alergia é clínica). **O bloqueio não impede agendar nem inativa o paciente**: 3.120 agendamentos recentes do SIGSS são de pacientes bloqueados. Auditado, com o valor anterior.
- **Importação:** `extrair-bloqueio-alergias.py` e `migrar-bloqueio-alergias.ts` (idempotente, só preenche o vazio): na base de implantação, 35.328 bloqueios e 22.646 pacientes com alergia; 823 sem paciente correspondente.

### Cadastro do paciente: documentos, dados sociais e foto (migration 0095)
- **Lacuna achada em `def_entidades_fisicas` (2.798 cadastros recentes):** o SIGSS guarda **foto** (52%), **RG** com órgão emissor, UF e emissão (32%), **grau de instrução** (40%), **estado civil** (24%), **religião** (18%), **nº da declaração de nascido vivo** (14%), **PIS** (9%) e **ocupação** (8%); o sistema novo não guardava nenhum.
- **Feito:** colunas em `cidadao`, catálogo `dominio_pessoal` (estado civil 8, grau de instrução 27, órgão emissor 31, religião 15; importado), formulário "Documentos e dados sociais" na ficha (função própria `atualizarDadosPessoais`: não mexe no formulário de contato, que apaga o que não vem) e **foto do cadastro** (JPG ou PNG de verdade pela assinatura do arquivo, até 2 MB, na pasta de anexos; trocar e remover; lê quem lê o cadastro, grava quem escreve nele, inclusive a recepção). Validações: PIS/PASEP com dígito verificador (`src/lib/domain/pis.ts`), DNV com 11 dígitos, CBO com 6 dígitos, UF do RG com 2 letras, emissão do RG não futura nem anterior ao nascimento, códigos de domínio dentro do catálogo. Auditado com o valor anterior.
- **Importação** (`extrair-dados-pessoais.py`, `migrar-dados-pessoais.ts`, só preenche o vazio): 34.726 pacientes atualizados na base de implantação; recusados 14 PIS inválidos, 117 DNV fora do padrão e **7.484 ocupações que não são CBO** (o SIGSS usa categorias próprias como XX1, XX2, XX4 e X61 no campo de ocupação; não importadas para não gravar CBO falso). **A foto não foi importada** (binário; fica para a importação real).
- **Não feito:** enviar esses campos no cadastro individual do e-SUS (grau de instrução, ocupação, religião e outros são campos opcionais do CDS; o gerador atual não os inclui) e a situação familiar entrou depois (migration 0096): domínio `SITUACAO_FAMILIAR` (7 itens, como "convive com companheiro(a) e filho(s)", "vive só"), campo no formulário e 16.845 pacientes importados (31% dos cadastros do SIGSS).

### e-SUS: dados sociodemográficos no cadastro individual (decisão)
- O bloco `informacoesSocioDemograficas` do CDS (classe `InformacoesSocioDemograficasThrift` do PEC 5.6.8) aceita grau de instrução (id 2), ocupação CBO 2002 (id 4), situação no mercado de trabalho (id 9), orientação sexual, identidade de gênero e outros; o gerador atual envia só os dois indicadores "deseja informar". **Não passei a enviar** grau de instrução nem ocupação: (1) o catálogo do SIGSS (`def_grau_instrucao.grin_cod_cad_individual`) repete códigos do e-SUS para escolaridades diferentes (o 2 vale "fundamental completo" e "pré-escola"; o 3 vale "médio incompleto" e "fundamental 1ª a 4ª"), então o mapeamento não é confiável, e a lista de valores do PEC para esse campo não foi lida; (2) ocupação fora da lista de CBO do PEC (7.484 cadastros do SIGSS têm categorias como XX1, XX2, X61) poderia fazer o PEC recusar fichas que hoje aceita. São campos opcionais; ao reavaliar, ler `SituacaoMercadoTrabalhoEnum` e o domínio de grau de instrução no PEC de treinamento e testar com o envio local antes de ligar.

### Conferências finais do módulo hospitalar e fichas (13/12/2026)
- **Prescrição hospitalar** (`tb_hosp_prescricao_medica`: 58.730 itens do último ano; `tb_hosp_prescricao_realizada` 349.812 aplicações no total): item, posologia, via, quantidade, concentração, apresentação, "imediata" ou por intervalo (hora, minuto) e observação existem na prescrição e na administração do sistema novo. **Diferença:** 4% dos itens (2.253) são de tipo "O" ou "A" (não medicamento: o SIGSS os guarda na mesma tabela; a natureza exata não consta no backup) e o sistema novo só prescreve medicamento.
- **Local de chamada** (`tb_atco_local_chamar`, 39.087): já coberto por `chamarPaciente` (guarda o local, reaproveita o último e alimenta o painel).
- **Sem uso (0 linhas):** fichas do SIAB (`tb_ficha_b_dia`, `_ges`, `_ha`, `_han`, `_tb`), complicação por Zika/microcefalia, avaliação de elegibilidade de atenção domiciliar, receituário oftalmológico, plano terapêutico. **Uso irrisório:** ficha de atendimento domiciliar (11 no total).

### Prescrição da internação: tipo do item (migration 0097)
- **Lacuna esclarecida:** em `tb_hosp_prescricao_medica`, 4% dos itens do último ano (2.253 de 58.730) não são medicamento: o tipo **"O"** são ordens de cuidado ou observação em texto livre ("favor aferir PA em 60 minutos", "pingar 3 gotas do colírio anestésico", "paciente liberada ao consultório", com frequência por hora) e o tipo **"A"** é a **prescrição de alta** (medicamentos para casa, como "1 comprimido de 6/6h se dor"; 795 itens). O sistema novo aceitava "medicamento / cuidado" em texto livre, mas exigia dose e via e não separava a alta.
- **Feito:** `prescricao_item.tipo` (MEDICAMENTO, CUIDADO, ALTA); **cuidado** não exige dose nem via (guardados como "—") e pode ser registrado como feito; **medicamento e alta** exigem dose e via; **prescrição de alta não se administra** no hospital (recusada com a mensagem); seletor "Tipo" na prescrição, marca CUIDADO ou ALTA na lista e sem o botão de dose para a alta. Auditado como antes (item não se edita; suspende-se com motivo).
- **Não coberto:** a impressão da prescrição de alta como receita (o sistema tem a receita ambulatorial; a alta hoje fica no prontuário da internação) e as frequências "imediata"/"minuto(s)" do SIGSS (texto livre na frequência).

### Painéis de chamada: voz (teste de escuta em 13/12/2026)
- O usuário ouviu a chamada no `/painel` e achou a voz ruim: o painel não escolhia a voz (usava a primeira pt-BR do navegador; neste Chrome só há as vozes antigas do Windows, Maria e Daniel) e falava "Senha N 0 0 2". **Ajuste:** a senha é falada por extenso ("Senha ene, zero, zero, dois. Guichê um."; `src/lib/domain/fala-painel.ts`), o painel escolhe a melhor voz pt-BR instalada (neural "Natural"/"Online" e a do Google antes das antigas; Maria antes de Daniel) e há um **seletor de voz** no canto do painel, que guarda a escolha no navegador. **No Edge há vozes neurais** ("Microsoft Francisca Online (Natural)", "Antonio") muito melhores; abrir o painel no Edge é a melhor correção na prática. A qualidade da voz depende do navegador e das vozes instaladas no computador do painel; o SIGSS usava o mesmo recurso do navegador (textToSpeech).

### Painéis de chamada: voz por servidor de síntese (VoiceStudio)
- **Pedido do usuário:** as vozes do navegador são ruins; usar um servidor de voz, como o VoiceStudio do servidor de IA. **Feito:** `src/server/voz.ts` e `GET /api/voz?t=<texto>` (exige sessão) chamam a API compatível com a da OpenAI (`POST {TTS_URL}/v1/audio/speech`, corpo `{model, voice, input, response_format:"wav"}`), com **cache em memória** das frases já geradas (a mesma senha e guichê não são sintetizados de novo), texto limitado a 200 caracteres e a letras, dígitos e pontuação comum, timeout de 30 s, resposta que não é áudio recusada e token, se houver, só no cabeçalho (nunca em log). Os três painéis (`/painel`, `/painel-recepcao`, `/painel-triagem`) tocam o áudio em fila; **se o servidor falhar, o painel fala com a voz do navegador**, então a chamada nunca fica muda. Variáveis de ambiente: `TTS_URL` (sem ela, só a voz do navegador), `TTS_MODELO` (padrão `omnivoice`), `TTS_VOZ`, `TTS_TOKEN`; passadas pelo `docker-compose.yml` e listadas em `.env.example`.
- **Validação:** 5 testes com um servidor falso que imita a API (formato do pedido, token, cache, erros, validação do texto) e o caminho completo no app em execução (rota 200 com WAV; texto com `<script>` recusado com 400; o painel pediu `/api/voz?t=Voz ativada`). **Não validado com o VoiceStudio real**: o endereço dele no servidor de IA ainda não foi informado (o VoiceStudio do Jarvis roda no computador do usuário, em `127.0.0.1:3900`, sob demanda; `192.168.1.217:3900` não respondeu) e a qualidade da voz depende dele. A qualidade e a velocidade (cerca de 2 s por frase na primeira vez, com o cache nas seguintes) só se confirmam ouvindo.

### Painéis de chamada: teste por nome e destino (13/12/2026)
- Testado no app local, com pacientes sintéticos na base de implantação: **consultório** (Consulta integrada › Chamar, "Consultório 2" e "Consultório 3" no `/painel`) e **triagem** (Acolhimento/Triagem › Chamar, "Triagem 1" no `/painel-triagem`). O painel mostra e atualiza corretamente. Ajuste: a voz lia a inicial do sobrenome como letra ("Maria esse"); agora fala só o nome e o destino ("Maria, Consultório 2."; na triagem sempre "Triagem N"), em `falaPaciente` (`src/lib/domain/fala-painel.ts`, com teste). O que se ouve só se confirma ouvindo.
- Correção de teste: `tests/transporte.test.ts` deixava viagens para trás e, após 100 execuções, a nova saía da lista (limite de 100 por data); agora limpa o que cria.

### Painel de chamada: como o SIGSS faz (lido no backup, `atbaChamado.js`)
- Consulta a última chamada a cada **3 s**; ao mudar a chamada, toca um **aviso sonoro**, espera 2,8 s e fala **só o nome** do usuário (`responsiveVoice`, "Brazilian Portuguese Female", ou áudio gerado no servidor, `atbaChamado/textToSpeech`); cada local tem uma **cor** mostrada ao lado do nome; sem chamada, mostra "Nenhum usuário chamado para atendimento em <data>".
- Adotado aqui: intervalo de 3 s e aviso sonoro (dois tons) antes da fala; o destino falado ("Consultório 2") foi pedido pelo usuário. **Não adotado:** cor por local (o cadastro de cores do local não existe aqui) e voz em nuvem (substituída pelo servidor de voz próprio).

### Locais de chamada com cor (SIGSS: cor do local no painel)
- Tabela `local_chamada` (0098: nome do local + cor `#RRGGBB`, único por unidade sem diferenciar maiúsculas), `src/server/locais.ts` (`listarLocais`, `salvarLocal` que cria ou troca a cor, `excluirLocal` lógico, `corDoLocal` com cor padrão para local sem cadastro), tela **Locais de chamada** (`/locais`, menu Agendamentos; só quem tem `usuario:gerir` grava) e marca de cor ao lado do local nos três painéis (`/painel`, `/painel-recepcao`, `/painel-triagem`). Cor validada no servidor (rejeita `red;background:...`), auditoria de inclusão, troca de cor e exclusão. 4 testes.

### Voz dos painéis: servidor Kokoro no servidor de IA (13/12/2026)
- O VoiceStudio é um app de Windows do PC do usuário, não existe no servidor de IA (`192.168.1.217`: só Ollama, Open WebUI e Evolution; GPU RTX 3060 com driver divergente, pede reboot). Por decisão do usuário, subiu-se um **Kokoro** (`ghcr.io/remsky/kokoro-fastapi-cpu:v0.2.4`, CPU, sem reboot) em `~/kokoro-tts/docker-compose.yml` no servidor, porta `192.168.1.217:8880` (só rede interna), `restart: unless-stopped`, limite de 4 GB, healthcheck. API compatível com `/v1/audio/speech`; vozes pt-BR `pf_dora` (usada), `pm_alex`, `pm_santa`.
- App: `TTS_URL=http://192.168.1.217:8880`, `TTS_MODELO=kokoro`, `TTS_VOZ=pf_dora` (`.env` do projeto, fora do git). **Validado** com o módulo do app contra o servidor real: 3 frases, WAV válido, 0,4 a 0,7 s cada, cache instantâneo. **Não ouvido** por quem implementou. Limitação do Docker Desktop deste PC: o container do app não alcança IPs da rede local; no desenvolvimento usa-se um repasse temporário no host (`host.docker.internal`). Num servidor de produção na mesma rede o endereço direto funciona.
- Backup/restauração: nada a guardar (sem dados; o modelo vem na imagem). Reinstalar: copiar o compose e `docker compose up -d`.

### Internação: receita de alta para imprimir
- Antes, o item de "Prescrição de alta" só ficava registrado. Agora a tela da internação mostra **"Gerar receita de alta (imprimir)"** quando há item de alta ativo: `receitaDeAlta` (`src/server/hospitalar.ts`) junta só os itens de alta ativos (sem medicamento do hospital, cuidado ou item suspenso) em uma receita do paciente, no nome de quem emite, e abre a impressão da receita existente. Vale também depois da alta registrada. Exige `prescricao:escrever` e `prontuario:escrever` e a internação da própria unidade; segue as regras da receita comum (tipo, controlado, ligação ao estoque) e grava auditoria com a origem. 1 teste novo.

### Painéis: teste de escuta do usuário e ajuste (13/12/2026)
- Resultado: o aviso tocou e a voz do Kokoro (`pf_dora`) ficou boa; a fala saiu só "Teste, Consultório 3". Pedido: aviso no estilo **"tim-dom"** e a fala **"Chamando <nome> no <local>"**. Feito: aviso de duas notas de sino (a segunda mais grave, com decaimento e harmônico), fala 1,7 s depois; `falaPaciente` agora diz "Chamando Maria no Consultório 2." / "Chamando Ana na Triagem 1.", com "no/na" conforme o local ("na" para sala, triagem, recepção, enfermaria, farmácia etc.) e local só com número virando "Consultório N". Testes atualizados.
- **Confirmado pelo usuário em 13/12/2026:** o aviso "tim-dom" e a fala "Chamando <nome> no <local>" com a voz Kokoro `pf_dora` "ficaram excelentes". Painel de chamada: voz, aviso e cor por local validados.

### Estoque em reais, com opção de ativar e desativar (decisão do usuário em 13/12/2026)
- SIGSS guarda valor unitário por item de entrada (`eeit_valor_unit_lote`), custo médio e valor por movimentação; 95% dos lotes têm custo. Aqui: `lote_estoque.valor_unitario` (0099; nulo = desconhecido, não zero) e `estabelecimento.valor_estoque` (0100, **desligado por padrão**), com botão **Ativar/Desativar** na tela do estoque (só administrador, auditado). Ligado: o formulário de entrada pede o **valor unitário** (aceita vírgula), o lote guarda o custo (entrada em lote existente faz **média ponderada** pelas quantidades; sem custo informado mantém o anterior) e a tabela de saldo mostra o **valor por produto e o total** (lotes dentro da validade e com custo; os sem custo ficam fora da soma e são marcados com `*`). Desligado: a coluna e o campo somem, o custo informado não é guardado e os já gravados ficam preservados e voltam ao religar.
- Cada **movimentação** grava o custo unitário **da data** (`movimentacao_estoque.valor_unitario`, 0101): entrada com o custo informado; dispensação, acerto e transferência com o custo do lote naquele momento; o custo do lote mudar depois não altera os movimentos antigos. A tabela de movimentações mostra o valor (quantidade × custo da data) quando o controle está ligado; movimentos anteriores a esta função ficam sem valor ("—"). A **transferência entre unidades leva o custo do lote** para a unidade de destino.
- Fora desta etapa: custo médio por produto e importação do custo antigo (virá com a importação real dos lotes).

### Pré-natal: risco por consulta (conferência de uso em 13/12/2026)
- Uso real no último ano (SIGSS `tb_prna_agco`, 3.665 consultas): altura uterina 100%, risco 100%, edema 45%, movimento fetal 42%, BCF 40%; **peso, altura e idade gestacional por ultrassom: 0 usos, não portados**. O risco gestacional da consulta usa os códigos 1 habitual, 2 intermediário e 3 alto (52% das consultas em alto risco).
- Novo: `gestacao_consulta.risco` (0102), com o risco vigente na data da consulta (nulo nas consultas antigas). O formulário de consulta ganhou **Risco gestacional** ("Manter o atual" por padrão): informando outro risco, a consulta o guarda e a gestação passa a ter esse risco (auditado, com a origem); só o risco já é um registro válido. 1 teste novo.
