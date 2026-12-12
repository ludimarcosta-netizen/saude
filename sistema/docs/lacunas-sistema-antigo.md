# Rotinas do sistema antigo × sistema novo (11/12/2026)

Volume = registros criados no último ano no sistema antigo (somente leitura). Ordem = prioridade de implantação (volume e peso no atendimento).

| # | Rotina do sistema antigo | Volume/ano | Sistema novo hoje | Ação |
|---|---|---|---|---|
| 1 | Hipótese diagnóstica (vários CIDs por atendimento) | 232 mil | **feito**: `atendimento_diagnostico`, campo "Outros CIDs", e-SUS envia todos, 111 mil migrados | BPA continua com o CID principal |
| 2 | Requerimento de exames (pedido com itens) + resultados | 196 mil | `exame_lab` 1 exame/linha | **migrado** (97,6 mil exames, 82 mil com resultado); 1.235 fora da SIGTAP carregada |
| 3 | Receituário / medicamentos receitados | 146 mil | **feito**: `receita` + `receita_item`, tela e migração (58,5 mil receitas, 140 mil itens) | **feito**: item da receita liga ao produto do estoque pelo nome exato (sugestões no formulário); sem correspondência fica texto livre. As 140 mil linhas migradas seguem texto livre |
| 4 | Plano odontológico (procedimentos por dente/face) | 149 mil | **feito**: `plano_odonto` + procedimentos (tela, FDI validado, 4,7 mil planos e 39 mil procedimentos migrados) | odontograma (estado de cada dente) ainda não |
| 5 | Chamada de pacientes (painel) | 97 mil | **feito**: `senha` + `/painel` | — |
| 6 | Antropometria e triagem de enfermagem | 46 mil / 35 mil | **feito**: `triagem` (tela, migração de 33 mil, medições na ficha e-SUS) | antropometria avulsa (`tb_antropometria`) ainda não migrada; glicemia sem tipo |
| 7 | Visita domiciliar / ACS | 33 mil | **feito**: `visita_domiciliar` (tela, 33 motivos, 29 mil migradas; 2,5 mil sem profissional identificável) | ficha de visita do e-SUS (envio) ainda não |
| 8 | Evolução de enfermagem | 32 mil | **feito**: `registro_enfermagem` (pronto-atendimento; tela, 31,4 mil migradas). Na internação continua `evolucao` | — |
| 9 | Prescrição médica hospitalar | 59 mil | **feito**: `medicacao_atendimento` + doses (pronto-atendimento: 54,9 mil prescrições, 53 mil doses). As 777 de internação não foram migradas | migrar as de internação; histórico não guarda quem aplicou a dose |
| 10 | Pedidos de distribuição entre unidades | 6 mil | **feito**: `pedido_distribuicao` (solicitar, atender com transferência FEFO entre estoques, cancelar; tela `/estoque/pedidos`) | histórico dos 6 mil pedidos antigos não migrado (baixo valor operacional) |
| 11 | Cadastro domiciliar / família | — | **feito**: `domicilio`, `familia`, cadastro individual e domiciliar (ver atualizações abaixo) | preencher microárea/tipo de imóvel/moradia |
| 12 | Anexos (`tb_arquivos`, 1,3 mi) | — | **feito**: anexos (1,3 mi migrados) | volume `ANEXOS_DIR` com backup em produção |
| 13 | Cotas/convênios de agenda | — | `agenda_horario` simples | avaliar necessidade |

Decisão de modelagem: cada rotina entra com tabela própria ligada a `atendimento`/`cidadao`/`estabelecimento` (FKs reais, auditoria), migração idempotente do histórico do último ano e teste com PostgreSQL real.

## Atualização: contato e endereço do cidadão
- O cadastro novo não tinha telefone, e-mail nem endereço (exigidos no cadastro individual do e-SUS). Agora `cidadao` guarda telefone, e-mail, CEP, logradouro, número, complemento, bairro, município (IBGE) e UF; há tela de edição e validação de formato. 15,4 mil cidadãos com atendimento no último ano receberam esses dados do sistema antigo (`scripts/migrar-contatos.ts`, só campos vazios). Município (IBGE) e UF ficaram sem migrar: o antigo não os liga ao cidadão de forma direta.
- Território: `equipe` (INE), `domicilio`, `familia` e `familia_membro` (tela `/territorio`, família na página do paciente). Migrados 12 equipes, 4,1 mil famílias e 12,3 mil membros; 245 famílias sem atendimento migrado ficaram de fora (o antigo não liga domicílio a unidade). Microárea não modelada (sem ligação clara no antigo).
- Ficha de Cadastro Individual do e-SUS: gerada (`gerarLoteCadastroIndividual`, identificação, filiação, contato, responsável familiar); condições de saúde e dados sociodemográficos não são coletados e não vão. Raça/cor, nacionalidade e nome do pai migrados (46 mil campos). Cadastro Domiciliar: gerado (`gerarLoteCadastroDomiciliar`), mas tipo de logradouro (DNE) e tipo de imóvel não são coletados: só saem com `ESUS_TIPO_LOGRADOURO_DNE` e `ESUS_TIPO_IMOVEL` (teste); condição de moradia, animais e renda não vão.
- Antropometria avulsa (tb_antropometria, só peso e altura): migrada para `triagem` (41,9 mil medidas do último ano; duplicatas de triagem pelo mesmo peso/dia/cidadão descartadas). Não precisou de tabela nova.
- Ficha de visita domiciliar ao e-SUS: bloqueada até confirmar a tabela de códigos do LEDI para "motivo da visita" e ter microárea/tipo de imóvel.
- Prescrições de internação: 755 itens migrados para `prescricao_item` (ligados à internação do mesmo cidadão que cobre a data; 20 sem internação correspondente ficaram de fora). As doses administradas não vieram (o antigo não guardava quem aplicou; o novo exige autor).
- Odontograma: tabela `plano_odonto_dente` (só dentes com achado: ausente, extraído, extração prevista, raio-X, sulco pigmentado), exibida no plano do paciente. 20,9 mil registros migrados dos planos do último ano. Edição pela tela (paciente → "Odontograma (marcar dente)"): `registrarDenteOdonto`, com FDI validado, auditoria e só planos do próprio estabelecimento.
- Teste no PEC de treinamento local (11/12/2026): Cadastro Individual, 20 de 20 fichas aceitas (exigiu município de nascimento, situação de rua, "deseja informar orientação/identidade" e uuid originador; os dois primeiros viraram campos do cidadão, ainda sem dado migrado, e o gerador usa `ESUS_MUNICIPIO_NASCIMENTO_PADRAO`/`ESUS_SITUACAO_RUA_PADRAO` só em teste). Cadastro Domiciliar: recusado; faltam condição de moradia (localização, posse da terra), tipo de endereço e os códigos DNE corretos (UF e tipo de logradouro; 52 e 81 foram recusados). O domicílio migrado também veio sem logradouro/bairro (o gerador usa o endereço do responsável). Corrigir exige reconsultar o sistema antigo (tb_domicilio), hoje fora do ar.
- PEC de treinamento local (11/12/2026), após ler as tabelas de domínio do banco do próprio PEC (autorizado): Cadastro Domiciliar 20/20 aceitas, Visita Domiciliar 40/40 aceitas, Cadastro Individual 20/20. Códigos reais em `src/lib/integracoes/esus/dominios.ts` (UF DNE, tipo de logradouro, motivos de visita, tipo de endereço). Valores de teste ainda configurados por variável (não coletados): tipo de imóvel, localização, situação de moradia, microárea, município de nascimento, situação de rua. A visita só aceitou CBO 5151xx (ACS/ACE); os demais viram pendência.
- BNAFAR em PRODUÇÃO (11/12/2026): posição de estoque aceita (HTTP 200) para os 4 estabelecimentos com estoque: 2382512 (261 lotes), 9013555 (287), 7743246 (263), 2438410 (439), protocolos 301943957 a 301943979. Fora do envio: lotes com CATMAT fora do padrão e sem CNPJ do fabricante (pendência de cadastro). Script ganhou `--pular N` para não duplicar. Só a posição; entrada/saída/dispensação não foram enviadas em produção.
- Servidor antigo voltou (11/12/2026). Migrados: 747 anexos restantes (1.668/1.668, 1.668 idempotentes), município de nascimento (15,4 mil; IBGE de 6 dígitos + dígito verificador calculado) e situação de rua (6,4 mil; só os marcados explicitamente como "não" — o antigo deixa 44 mil nulos, que seguem "não informado"), e endereço real dos 4,1 mil domicílios (logradouro, bairro, número, CEP via `tb_imoveis.logr_idp`). Ainda sem dado real: situação de moradia e tipo de imóvel/localização no domiciliar (o antigo só tem zona "u" nas localidades), e microárea.
- Domicílio agora guarda microárea, tipo de imóvel, localização (urbana/rural/periurbana) e situação de moradia (migração 0031), preenchidos no cadastro de família em Território. As fichas e-SUS (domiciliar e visita) usam esses dados e só caem no valor padrão de teste quando o domicílio não os tem. Os 4,1 mil domicílios migrados seguem sem esses campos (o sistema antigo não os guarda), então precisam ser preenchidos pelas equipes.

## Estado e pendências para a próxima sessão (11/12/2026)
Sistema local completo e testado (157 testes, E2E em `tests/e2e/`). Últimos commits: 4000506 (odontograma editável), fd0cb65 (receita ligada ao estoque), 0fe70df (tela `/usuarios` para CNS/CBO), d6f1393 (E2E).

**Decisão vigente do usuário:** NÃO enviar nada ao Ministério (RNDS, BNAFAR, SISAB/PEC oficial) até pedido expresso. Já enviado antes dessa decisão: só posição de estoque ao BNAFAR de produção.

**Depende de preenchimento (não de código):**
- CNS/CBO: 22 profissionais ativos sem CBO e 18 sem CNS na base migrada (admin em `/usuarios`).
- Microárea, tipo de imóvel, localização e situação de moradia dos 4,1 mil domicílios (Território).

**Antes de produção:** limpar dados de teste da base `saude`; trocar a senha do sistema antigo; backup do volume `ANEXOS_DIR` (ver `docs/implantacao.md`).

**Se o usuário retomar o Ministério:** RNDS produção (precisa do BRRNDS, não localizado nos arquivos; procurar no Cérebro/`~/.agents/CREDENCIAIS.md`); PEC/SISAB oficial; chamado ao DATASUS para BNAFAR entrada/dispensação (404); SINAN sem exportação (layout NINDIN não validável sem SINAN NET); AIH não validada.

**Decisão em aberto:** cotas/convênios de agenda (implementar só se usarem).

**Lacunas menores:** BPA usa só o CID principal; 140 mil linhas de receita migradas em texto livre; doses de prescrição migradas sem autor; 1.235 exames fora da SIGTAP carregada (5.068 procedimentos).
