# Integrações com o Ministério da Saúde

> **Nota (14/12/2026):** A tabela-resumo inicial abaixo ficou desatualizada em alguns pontos após os testes de 10–13/12/2026. Consulte [MATRIZ_PARIDADE.md](./MATRIZ_PARIDADE.md) e as seções datadas abaixo para o estado real verificado.

Requisito inegociável: receber e enviar dados do governo federal. Esta página separa o que está
**implementado e testado** do que **depende de credencial ou de especificação oficial ainda não conferida**.
Nada aqui é "integrado ao vivo" até constar como `validado-ao-vivo`.

| Sistema | Natureza | Direção | Pré-requisito externo | Estado |
|---|---|---|---|---|
| RNDS (FHIR R4: imunização, resultados) | API HTTPS, mTLS | envio/recebimento | Certificado ICP-Brasil (A1) do estabelecimento, conta gov.br, credenciamento e homologação no portal RNDS | Bundle de imunização gerado e validado por schema próprio; **perfis BR-Core/guia oficial não conferidos**; transporte exige credenciais |
| CADSUS/CNS (PDQ/PIX) | Webservice | recebimento | Credencial CADSUS do município | Não implementado |
| Hórus/BNAFAR (SI-BNAFAR) | API REST JSON (`jwt`) | envio | Credencial do município (HML e PRD) | **Posição de estoque aceita em homologação (HTTP 200)**; entrada, saída e dispensação a implementar; produção não enviada |
| e-SUS APS (LEDI 8.7.5 → PEC) | Arquivos Thrift (.esus, TBinaryProtocol) ou XML, enviados por API ao PEC do município | envio | Credencial de integração criada no PEC do município; PEC 5.6.2+ | **Serialização implementada** (Thrift binário próprio, validado contra o IDL oficial: id e tipo de cada campo; bytes conferidos com a especificação do protocolo) para a ficha de Vacinação + DadoTransporte + lote ZIP `.esus`. Falta: aceitar num PEC real e demais fichas |
| BPA-C/BPA-I (SIA) | Arquivo texto de layout fixo | envio | Layout público DATASUS (obtido) | **Gerador implementado** conforme `Layout_Exportacao_BPA.pdf` (09/07/2026): posições conferidas campo a campo em testes. Falta provar aceitação importando no BPA Magnético (precisa de Firebird 1.5 = admin) |
| SIGTAP | Zip com largura fixa + layout | recebimento | Download público DATASUS | Leitor dirigido por layout implementado e testado com amostra sintética |
| CNES | XML | recebimento | Exportação CNESNet | Leitor com **nomes de tag provisórios**, a conferir com arquivo real |
| SISAIH01 / APAC / RAAS / SINAN / SI-PNI | Arquivos | envio | Layouts oficiais | Não implementado |

## Como o sistema prova conformidade
1. **Contrato por esquema:** cada adaptador valida entrada (zod) e saída contra o formato oficial; testes em `tests/`.
2. **Modos:** `INTEGRACOES_MODO=mock|homologacao|producao` (padrão `mock`). Sem credenciais, `homologacao` falha com erro explícito, nunca finge sucesso.
3. **Prova ao vivo:** só após credenciamento. Registrar protocolo de retorno do MS como evidência.

## RNDS: fatos conferidos em rnds-guia.saude.gov.br (2026-12-10)
- Homologação: Auth `ehr-auth-hmg.saude.gov.br`; EHR `ehr-services-hmg.saude.gov.br` (a página "conector" cita outro host; confirmar com DATASUS).
- Produção: Auth `ehr-auth.saude.gov.br`; EHR por UF (ex. `sp-ehr-services.saude.gov.br`), definida pelo CNES.
- Token: GET ao Auth, depende do certificado digital vinculado ao estabelecimento; resposta JSON com `access_token` (validade ~30 min; reutilizar).
- Envio: `POST https://{host}/api/fhir/r4/Bundle` com `X-Authorization-Server: Bearer <token>` e `Authorization: <CNS do profissional>`; sucesso HTTP 200 com `Location` = id RNDS.
- **Não conferido:** caminho exato do token, perfil de Imunização (RIA).

## e-SUS LEDI: fatos conferidos (integracao.esusaps.bridge.ufsc.tech/ledi, 2026-12-10)
- LEDI APS 8.7.5, compatível com PEC e-SUS APS 5.6.2+. Formatos: Thrift (arquivo `.esus`, `dadoTransport` serializado com TBinaryProtocol, nome = uuid + `.esus`) ou XML.
- API do PEC: `POST {url}/api/recebimento/login` (campos `usuario`, `senha`; retorna cookie `JSESSIONID`) e `POST {url}/api/v1/recebimento/ficha` (campo `ficha` com o arquivo). Credenciais geradas pelo administrador do PEC; HTTPS obrigatório.
- Transporte: `uuidDadoSerializado`, `tipoDadoSerializado` (Vacinação=14, Atendimento Individual=4, Cadastro Individual=2, Procedimentos=7 …), `cnesDadoSerializado`, `codIbge`, `ineDadoSerializado`, `numLote`, `remetente`, `originadora`, `versao`.
- IDL oficial obtido (2026-12-10) do repositório público `laboratoriobridge/esusaps-integracao` (pasta `thrift/`, sem licença declarada: não copiado para este projeto). O teste `tests/ledi.test.ts` compara os esquemas com o IDL quando `ESUS_IDL_DIR` aponta para essa pasta.
- Divergência encontrada: a página de documentação marca `uuidInstalacao` como obrigatório, mas o IDL o declara `optional`; seguimos o IDL.
- **Não obtido:** tabelas de códigos (imunobiológico, dose, estratégia, fabricante, CBO) e regras de combinação de vacinas (a validação cobre só regras estruturais).

## BPA: layout obtido (2026-12-10)
- Fonte: `ftp://arpoador.datasus.gov.br/siasus/Documentos/BPA/Layout_Exportacao_BPA.pdf` (306 KB, 09/07/2026). Header 132 colunas, BPA-C 50, BPA-I 353 (com CRLF); campo de controle = (soma de código+quantidade) mod 1111 + 1111.
- BPA Magnético 05.01 (obrigatório desde 17/11/2026) extraído em `ferramentas/BPA` (fora do git). Requer Firebird 1.5 como serviço do Windows: exige administrador, **não instalado**. Passos: executar `ferramentas\BPA\Firebird155.exe` e depois `ferramentas\BPA\Install.exe` como administrador; importar o arquivo gerado pelo menu de importação do BPA.
- (histórico) tentativa anterior com manuais da SES-DF não trouxe o layout.
- Manuais operacionais públicos da SES-DF (BPA 2023 e SIA 2025) foram baixados e lidos: descrevem o uso do BPA Magnético (importar/exportar remessas), **não** as posições do arquivo. Layout TOTVS: HTTP 403.
- Fonte provável do layout: documentação técnica do BPA no DATASUS (`datasus.saude.gov.br/transferencia-de-arquivos`, carregada por script) ou o próprio BPA Magnético instalado (gera/importa arquivos de teste). Sem isso, `bpa/bpai.ts` permanece travado.

## Pendências que bloqueiam a validação do sistema
- Credenciamento RNDS em homologação (certificado ICP-Brasil A1 do Fundo Municipal de Saúde / estabelecimento).
- Obter as especificações oficiais vigentes: Guia de Integração RNDS e perfis BR-Core, LEDI APS (integracao.esusab.ufsc.br/ledi), layout BPA/SIA e SISAIH01 (DATASUS), CNES XML.
- Credenciais reais bloqueiam só RNDS, CADSUS e Hórus. As integrações por arquivo (e-SUS, BPA, SISAIH01, SIGTAP, CNES) dependem apenas de obter as especificações públicas; nesta sessão SIGTAP recusou conexão e a página DATASUS não listou layouts. Nenhum layout foi escrito de memória.
- Decisão a confirmar: certificado do **Fundo Municipal de Saúde** (CNPJ 07.729.810/0001-22, citado no TR hospitalar) × e-CNPJ da Prefeitura já existente para outro sistema.

## SIGTAP (2026-12-10)
Tabela Unificada 202611 baixada do FTP oficial (ftp2.datasus.gov.br/pub/sistemas/tup/downloads) e carregada por `scripts/importar-sigtap.ts` (5.068 procedimentos, 2.719 CBO, 195.396 vínculos procedimento×CBO). Validação de procedimento no atendimento e de CBO no BPA usa essa base. Ainda não aplicado: faixa etária e exigência de CNS por procedimento.

## RNDS: primeira troca real (2026-12-10, homologação)
- Certificado: A1 ICP-Brasil do Fundo Municipal de Saúde (CNPJ 07.729.810/0001-22), válido até 22/01/2027. PFX com criptografia legada: Node precisa de `--openssl-legacy-provider`.
- **Autenticação OK:** `GET https://ehr-auth-hmg.saude.gov.br/api/token` com mTLS devolveu HTTP 200 e token de 30 min (`scripts/rnds-token.ts`, `rnds/autenticacao.ts`).
- Serviço FHIR (`ehr-services-hmg.saude.gov.br`) alcançável: sem `User-Agent` o firewall devolve 403; com ele, 404 para um CNS de teste inexistente. **Envio de Bundle de imunização ainda não feito**: exige CNS real de profissional vinculado ao estabelecimento, solicitante habilitado para a RNDS e paciente cadastrado no ambiente.

## BPA: aceito pelo programa oficial (2026-12-10)
- BPA Magnético 05.01 (DATASUS) com Firebird 1.5, instalado nesta máquina; login padrão do manual.
- Arquivos gerados pelo sistema (`scripts/gerar-bpa.ts`, competência 202612, dados de teste) importados por *Importação de Remessa BPA/BPI*: **BPA-C e BPA-I aceitos** ("Importação foi feita com sucesso").
- Rotina de **Consistência** executada: "Consistência Concluída!" (processou `0000001-202612--225125-001-01`).
- O BPA-C aparece em *BPA-C – Boletins Existentes no Movimento* com CNES, competência, folha, seq, procedimento, CBO, idade e quantidade idênticos ao arquivo (ver `docs/evidencia-bpa-magnetico-bpac.png`).
- Limites do teste: dados sintéticos (CNES 0000001); o KIT de tabelas do SIA não foi importado (só o TUP em texto), então a crítica de tabelas do programa pode ser parcial; não houve exportação para o SIA/gestor.

## RNDS: recebimento real e validação do envio (2026-12-10, homologação)
- **Host corrigido:** o serviço de homologação é `ehr-services-hmg.saude.gov.br` (hífen). Com o host antigo tudo respondia 404.
- **Recebimento real de dados do governo:** `GET /api/fhir/r4/Practitioner/{CNS}` e `GET /api/fhir/r4/Patient/{CNS}` responderam HTTP 200 com os recursos FHIR do profissional e de um cidadão (CNS fornecidos pelo usuário). Cabeçalhos: `X-Authorization-Server: Bearer <token>`, `Authorization: <CNS do profissional>`, `User-Agent` obrigatório.
- **Envio:** `POST /api/fhir/r4/Bundle` (documento RIA rotina, `rnds/ria.ts`, modelo do guia `igorevan/ria-ig`). O validador da RNDS (a) recusou o primeiro envio por faltar a extensão `BRCondicaoMaternal` (corrigido) e (b) aceitou a estrutura, parando em `EHR-ERR881`: o sistema de origem `BRRNDS-<solicitante>` não está autorizado para o certificado.
- **Pendente:** número do solicitante (identificador atribuído pelo DATASUS no credenciamento do Fundo no Portal de Serviços). `scripts/rnds-enviar-ria.mts --solicitante=<n> --paciente=<CNS> --profissional=<CNS> --cnes=<CNES>` faz o envio; sucesso = HTTP 201 + cabeçalhos `location`.
- Códigos de imunobiológico, fabricante, grupo de atendimento e estratégia do script são os do exemplo do guia: precisam ser reconferidos contra as tabelas ao registrar vacinas reais.

## RNDS: consulta de cidadão no sistema (2026-12-10)
`rnds/consulta.ts` + `server/consulta-rnds.ts` + rota autenticada `GET /pacientes/rnds?id=<CNS|CPF>`: consulta `Patient/{id}` na RNDS com o CNS do usuário logado, converte para o formato do sistema e audita a leitura (sem gravar os dados retornados). Verificado em homologação: cidadão existente devolve nome, sexo, nascimento, CPF e CNS; CNS inexistente devolve 404 → `null`. Ainda não há botão na tela de cadastro.

## RNDS: envio de imunização ACEITO (2026-12-10, homologação)
`POST /api/fhir/r4/Bundle` (RIA rotina) do nosso sistema retornou **HTTP 201**; reenvio do mesmo documento retornou `EHR-ERR823` (já existe no repositório), confirmando a gravação.
Condições para o aceite (todas necessárias):
- Certificado vinculado ao solicitante `BRRNDS-<n>` (ERR881 se não): o solicitante do município é o do certificado do SPRNDS/MV, não o do certificado do Fundo.
- Profissional com vínculo CBO ativo no CNES de origem, entre os estabelecimentos autorizados à credencial (ERR906 se não). Aceito: vacinador da unidade com CBO 322205 (técnico de enfermagem); CBO 223505 não passou na validação do vínculo.
- Bundle com extensões BRGrupoAtendimento e BRCondicaoMaternal (VAL-PROFILE 422 se faltar).
Configuração: `RNDS_PFX_CAMINHO`, `RNDS_PFX_SENHA_ARQUIVO`, `RNDS_SOLICITANTE`. Identificadores reais ficam fora do repositório.

## CNES real (2026-12-10)
`scripts/importar-cnes.ts [IBGE6]` lê a API aberta do CNES (`apidadosabertos.saude.gov.br`, 20 itens por página, paginada), grava/atualiza estabelecimentos por CNES (idempotente, auditado) e classifica o tipo (UBS, HOSPITAL, VIGILANCIA...). Chapadão do Céu (520547): 28 estabelecimentos importados. Origem: dado aberto, sem credencial. Não envia nada ao CNES; é só carga de referência.

## Hórus / BNAFAR (assistência farmacêutica): análise, não implementado
- O webservice SOAP antigo (WSBNDAF) foi desativado em 28/02/2025. O envio dos sistemas próprios passou ao **SI-BNAFAR**, diário (D-1), com manual de integração (v1.20, 04/2025), massa de homologação e coleção Postman obtidos pelo portal de serviços do DATASUS (servicos-datasus.saude.gov.br), que também fornece as credenciais. Sem esses documentos e credenciais não há como montar o layout com segurança; o sistema não inventa o formato.
- A RNDS também tem o modelo "Dispensação ou Fornecimento de Medicamento" (perfil RNDSDispensacaoMedicamento 2.0.0, FHIR R4, publicado pelo Ministério da Saúde). Campos obrigatórios identificados: identificador do item, status, medicamento (referência), paciente (identificador), executor, receita que autoriza (identificador da prescrição na RNDS), tipo de dispensação, quantidade, data de entrega, recebedor, posologia (frequência, via, dose) e indicação de substituição. Depende de a prescrição existir na RNDS e dos terminologias do catálogo de medicamentos; ainda não foi testado em homologação.
- Hoje o sistema controla estoque e dispensação local (estoque.ts). Próximos passos: obter o manual do SI-BNAFAR e as credenciais; só então gerar o envio diário e validar em homologação.

## SI-BNAFAR: layout real extraído do sistema antigo (schema `sphorus`, produção 2023–2026)
Fonte: JSONs efetivamente enviados pelo sistema antigo (tabelas `horus_sync`/`horus_sync_item`), 3.7 mil lotes de envio. Nenhum dado pessoal ou credencial copiado.
- Autenticação: `POST https://servicos.saude.gov.br/jwtauth/auth` (homologação: `servicoshm.saude.gov.br`) com usuário/senha do portal DATASUS por município (tabela `horus_user_ministry`). API: `https://servicos.saude.gov.br/bnafar` (hml: `servicoshm.saude.gov.br/bnafar`).
- Endpoints (por IBGE do município): `/produto/ibge/{ibge}/posicao-estoque/`, `/entrada/`, `/saida/`, `/dispensacao/`, `/avaliacao/`.
- Cada envio: `{ estabelecimento:{cnes,tipo:"F"}, caracterizacao:{...}, itens:[...] }`; item: `codigoOrigem`, `numero` (código CATMAT BR…), `tipoProduto` ("B" básico, "S" especializado), `lote`, `dataValidade`, `cnpjFabricante`, `quantidade`, `valorUnitario`, `terminologia:"CATMAT"`.
- Posição: caracterizacao `{codigoOrigem, dataPosicaoEstoque}` (envio diário, D-1).
- Entrada: `{codigoOrigem, cnesCnpjDistribuidor, dataEntrada, numeroDocumento, tipoEntrada:"E-T"…}`.
- Saída: `{codigoOrigem, estabelecimentoDestino, dataSaida, tipoSaida:"S-TR"…}`.
- Dispensação: `{caracterizacao:{codigoOrigem,dataDispensacao}, usuarioSus:{cpf,altura,peso}, estabelecimentoDispensador:{cnes}, itens:[{…item, cid10, dataCompetenciaDispensacao, profissionalPrescritor:{cns,cpf,cnesEstabelecimentoPrescritor}}]}`.
- O antigo guardava o "de-para" de produto local → CATMAT (`horus_from_to_product`), e o retorno do ministério por item (`horus_integration_ministry.code_ministry_registered`).
- Credenciais do portal ficam no banco antigo; não migrar para o repositório. O novo sistema deve lê-las de variável de ambiente.

## Mapa do banco antigo (PostgreSQL 16, `sigsaudej`) — levantamento somente leitura
- 4 schemas: `public` (2.560 tabelas, 4.352 chaves estrangeiras), `sphorus` (72, Hórus/BNAFAR), `public_health_sso` (6), `remweb` (5).
- Prefixos em `public`: `tb_` 2.046 (negócio: agendamento, atendimento, receituário, procedimentos, laboratório, estoque, odonto, regulação), `def_` 169 (replicação/definições), `rnds_` 111, `p_` 38, `messenger_` 33, `panel_` 30, `monitoring_` 20, `cns_` 18, `legacy_` 16, `agnd_` 11. Tabelas `*_aud` são trilha de auditoria (Hibernate Envers).
- Maiores tabelas de negócio (linhas aprox.): `tb_config_agenda_profi` 2,3 mi, `tb_agendamento_consulta` 1,1 mi, `tb_lab_exames_realizados_linha` 3,1 mi, `tb_procedimentos_realizados` 1,8 mi, `tb_hipotese_diagnostica` 1,6 mi, `tb_odonto_denticao_plano` 1,4 mi, `tb_arquivos` 1,4 mi.
- RNDS no antigo: o módulo `rnds_*` existe (RAC, REDFM = dispensação, RIRA = alta, vacina, de-para de CBO/CID/via/unidade), mas as tabelas `rnds_rac`, `rnds_redfm`, `rnds_rira_sync` e `rnds_integration_log` estão **vazias**; a configuração indica `SIGSS_INTEGRATION=ENABLE` e `VACCINE_INTEGRATION=DISABLE`, isto é, o município enviava pela integração do SIGSS. Só o Hórus/BNAFAR tinha tráfego real (3.7 mil lotes).
- Próximo passo da migração: mapear as `tb_*` do núcleo (cidadão, atendimento, agendamento, procedimento, receita, estoque) para as tabelas do novo sistema, por amostragem de colunas, e migrar com script idempotente.

## Migração de cidadãos (feita em 10/12/2026)
- Origem: `def_entidades` + `def_entidades_fisicas` + `tb_info_saude_entidade_fisica` (CNS em `isen_num_cad_sus`). Extração somente leitura para um JSONL **fora do repositório** (contém dados pessoais); importação com `scripts/migrar-cidadaos.ts` em um banco separado (`saude_migrado`), não no banco de testes.
- Resultado: 54.334 linhas lidas, 53.215 cidadãos importados (51.280 com CPF, 43.890 com CNS), 1.119 duplicados no arquivo descartados, 2 CNS inválidos anulados, 0 CPF inválido. Segunda execução importa 0 (idempotente).
- Pendente: produtos e lotes (`tb_produtos`, `tb_lote_produtos`), estabelecimentos (`tb_unidades_saude_cnes`), profissionais, atendimentos e histórico clínico.

## Migração de estoque (feita em 10/12/2026)
- Fonte: última posição de estoque enviada ao BNAFAR por lote (`sphorus.horus_sync_item`, `codigoOrigem` = id do lote no antigo), a partir de 01/12/2026, com nome/unidade do produto via `tb_lote_produtos → tb_detalhes_produtos → tb_produtos`. O estoque no antigo não tem unidade no lote; a unidade vem do CNES do envio.
- `scripts/migrar-estoque.ts` (banco `saude_migrado`): 1.538 linhas → 230 produtos, 1.393 lotes em 4 unidades (CNES 2438410, 9013555, 2382512, 7743246); idempotente. Lotes repetidos no arquivo (mesmo produto/lote/validade) ficam com a última quantidade.
- Qualidade para o BNAFAR: 1.250 de 1.393 lotes passam na validação da posição; 89 têm CATMAT fora do padrão (ex.: `0011041` sem prefixo BR) e 54 não têm CNPJ do fabricante. Precisam de correção no cadastro antes de enviar.

## Migração de usuários (feita em 10/12/2026, autorizada pelo responsável)
- Fonte: `def_usuarios_sistema` (login, `usis_password_sigss` = MD5 de 32 hex, sem sal) + nome (`def_entidades`) + CNS (`tb_profissionais_saude`).
- `scripts/migrar-usuarios.ts`: 528 usuários importados (25 inativos), 31 sem hash MD5 (não importados: precisam de senha nova), 5 logins repetidos descartados. Acesso inicial: perfil RECEPCAO em todos os 4 estabelecimentos (menor privilégio); o ADMIN deve ajustar perfil e unidade de cada um.
- O hash entra como `md5$<hex>` e `conferirSenha` o aceita só para esse prefixo; no primeiro login bem-sucedido `autenticar` regrava em scrypt. **Não confirmado** que o MD5 é de `senha` pura (não há senha conhecida para testar); se o login falhar, o usuário usa "definir senha". Risco: MD5 sem sal é fraco até a primeira entrada; recomenda-se forçar troca e remover hashes legados não usados após 30 dias.

## BNAFAR: acesso resolvido (11/12/2026)
- **Causa do 403:** o cabeçalho das chamadas é `Authorization: jwt <token>` (o login devolve `token_type: "jwt"`). Com `Bearer` o gateway responde 403 "Access Denied" em qualquer rota. Não era falta de permissão: o token traz 43 papéis BNAFAR e portfólio MUNICIPAL 520547.
- **Credenciais:** o banco antigo (`sphorus.horus_user_ministry`) guarda duas senhas para o mesmo usuário do município: uma vale só em homologação, a outra só em produção. Login e chamadas funcionam nos dois ambientes.
- Cliente: `src/lib/integracoes/bnafar/cliente.ts`; envio: `scripts/bnafar-enviar-posicao.mts <cnes> [homologacao|producao] [--max N] [--enviar]`.
- **Homologação aceitou** posição de estoque (HTTP 200, `codigoRegistro` devolvido). Regras aprendidas: `valorUnitario` obrigatório (o antigo enviava 0,01 em quase tudo; o cadastro novo ainda não guarda preço), `terminologia: "CATMAT"`, de 1 a 100 itens por envio (MSG45).
- A homologação só conhece uma parte do catálogo: o restante volta 422 MSG09 "Número do Produto inválido". Em produção esses mesmos códigos eram aceitos pelo sistema antigo.
- Produção: **nada enviado** pelo sistema novo. O sistema antigo parou de integrar em 02/12/2026 (166 posições pendentes desde então).

## Migração de atendimentos — 1 ano (feita em 10/12/2026, para teste)
- Fonte: `tb_atendimento_consultas` (últimos 12 meses) → `tb_agendamento_consulta` (paciente via `isen`→`entf`, unidade via `tb_unidades_saude_cnes`) + `def_usuarios_sistema` (profissional por `usis_idp`) + `tb_hipotese_diagnostica` (SOAP em `hpdn_soap`/`hpdn_soap_obs`; CID de `tb_cid`).
- `scripts/migrar-atendimentos.ts` (banco `saude_migrado`): 119.691 lidos → **118.427 importados** como FINALIZADO; 1 sem paciente, 1.238 sem profissional identificado, 25 sem unidade (descartados e contados); 3 estabelecimentos novos (um deles CNES 4486110). Idempotente (segunda execução importa 0).
- Mapeamento: S = sintomas + hipótese S; O = observação + hipótese O; A/P = hipóteses A/P; CID = primeira hipótese com CID válido. Horários tratados como Brasília.
- Produção: rodar a extração sem o filtro de 1 ano (hoje `now() - interval '1 year'` em `extrair.py`, fora do repositório) e o mesmo script.

## RNDS em PRODUÇÃO: leitura validada (10/12/2026)
- O banco antigo (`rnds_configuration`) mostra que o município já enviava à RNDS em produção (`go-ehr-services.saude.gov.br`, CNES 7201400) com o mesmo certificado e-CNPJ usado aqui (arquivo da Fernanda; senha só em arquivo local).
- **Token de produção obtido** (`ehr-auth.saude.gov.br`, mTLS) e **GET Patient em produção = HTTP 200** (paciente de teste do próprio responsável), usando como cabeçalho `Authorization` o **CNS do gestor cadastrado na configuração RNDS do sistema antigo**. Com CNS de outro profissional (não vinculado ao solicitante) a produção retorna 401.
- Node precisa de `--openssl-legacy-provider` para esse PFX. Ferramenta: `scripts/rnds-consultar.ts`.
- **Não foi gravado nada em produção.** O envio de dados clínicos reais (ex.: vacinação) a produção exige confirmação do responsável, pois cria registro permanente no prontuário nacional do paciente.

## e-SUS: ficha de Atendimento Individual (10/12/2026)
- `src/lib/integracoes/esus/atendimento-individual.ts`: esquemas Thrift conferidos id a id e tipo a tipo contra o IDL oficial (`ficha_atendimento_individual.thrift`, `common.thrift`; teste com `ESUS_IDL_DIR`), validação local (CNS/CPF, datas, turno 1–3, tipo 1/2/4/5/6, CID-10, limites 1–99) e DadoTransporte tipo 4.
- `src/server/esus.ts` → `gerarLoteAtendimentoIndividual`: atendimentos FINALIZADOS do período e da unidade, uma ficha por profissional/dia (máx. 99 por ficha), ZIP de arquivos `.esus`. Profissional sem CNS/CBO ou paciente sem CNS/CPF viram pendência, não ficha.
- Subconjunto: sem medições (vitais), medicamentos, exames e encaminhamentos (exigem `double` e structs adicionais). Codificações de `sexo` (0/1/4), `localDeAtendimento` e `tipoAtendimento` seguem o LEDI mas **não foram aceitas por um PEC real**; é o que o instalador do PEC 5.6.2+ vai validar. Os usuários migrados do sistema antigo ainda não têm CBO.

## BNAFAR: saída aceita; entrada e dispensação indisponíveis no ministério (11/12/2026)
- `movimentos.ts` monta entrada, saída e dispensação. **Saída aceita em homologação** (HTTP 200, `codigoRegistro`). Posição de estoque também.
- `POST .../entrada/` e `.../dispensacao/` retornam **404** em homologação e em produção (sondagem com corpo vazio), e `avaliacao` também. O próprio sistema antigo registrou "Endereço da url não encontrado" para `entrada` em 26/10 e 17/11/2026. O problema está no lado do ministério (rota não publicada): pedir ao suporte DATASUS/SI-BNAFAR.

## Procedimentos e BPA com dados reais (11/12/2026)
- `scripts/migrar-procedimentos.ts` preenche `atendimento.procedimento` (SIGTAP, 10 dígitos) a partir de `tb_procedimentos_realizados`: 73.749 atendimentos atualizados (idempotente; 548 sem atendimento correspondente). Códigos locais `0098…` entram por último na escolha.
- Dados reais expuseram 2 falhas do gerador de BPA, corrigidas: CID com ponto (`J06.9`) estourava o campo de 4 caracteres e nome com mais de 30 caracteres derrubava o arquivo. Também removido o N+1 da consulta à SIGTAP (BPA de um mês: ~0,2 s).
- Resultado (competência 2026-11): Hospital 331 linhas válidas e 1.850 pendências; UBS Campo Verde 553 linhas e 727 pendências. Causas: profissional sem CNS (≈ 350) ou sem CBO (≈ 300) e CBO que não executa o procedimento. A correção está no cadastro do profissional (`cnes-completar-profissionais.ts` e CBO real), não no código.

## e-SUS com volume real (11/12/2026, PEC 5.6.8 de treinamento)
- Dezembro 1–10: 19 de 19 fichas aceitas (HTTP 201) depois de tirar dentistas da ficha de atendimento individual (o PEC recusa CBO 2232xx nela; odontologia exige a ficha própria, não gerada).
- Novembro, Hospital (CNES 2438410): 182 fichas geradas, **178 aceitas**; 4 recusadas pelo próprio PEC: CBO 225225 e 225151 (CBO inválido na ficha) e CID R50.1 (CID inválido). Pendências locais (453): 300 por profissional sem CNS, 123 por profissional sem CBO, 18 sem CID.
- Novembro, UBS Campo Verde: 27 fichas; 1.410 pendências (639 sem CID, 489 profissional sem CNS, 282 odontológicos).
- `scripts/esus-gerar-lote.ts` aceita um 4º argumento (CNES) e resume as pendências por motivo.
- Continua sendo instalação de treinamento: valida o formato, não transmite ao SISAB.

## Ficha de Atendimento Odontológico (11/12/2026)
- Implementada (`atendimento-odonto.ts`, ids conferidos no IDL público `laboratoriobridge/esusaps-integracao`, layout-ras). Dentista (CBO 2232xx) vai nela; o PEC de treinamento aceitou a ficha.
- O PEC exige `tiposEncamOdonto` e `tiposVigilanciaSaudeBucal` (vigilância aceita 1–6). O prontuário não captura esses dados e o sistema não inventa valor clínico: sem `ESUS_ENCAM_ODONTO` e `ESUS_VIGILANCIA_BUCAL` o atendimento fica como pendência. Falta capturar no atendimento odontológico.
