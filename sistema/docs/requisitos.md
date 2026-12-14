# Matriz de rastreabilidade de requisitos

> **Nota (14/12/2026):** Este documento reflete o retrato inicial de 10/12/2026. O estado consolidado e o corte objetivo de 12 meses estão em [MATRIZ_PARIDADE.md](./MATRIZ_PARIDADE.md).

Fontes: `diretrizes/UBS.pdf` (TR Atenção Primária, 2021–2024) e `diretrizes/HOSPITALAR.PDF` (TR Hospitalar, 2025–2028).
Estados: **FEITO** (código + teste), **PARCIAL**, **PENDENTE**, **BLOQUEADO** (depende de externo).
MS = integração com Ministério da Saúde (inegociável).

## Transversais (ambos os TRs)
| ID | Requisito | MS | Estado |
|---|---|---|---|
| REQ-GER-01 | Web multiplataforma, sem plug-ins | | PARCIAL (Next.js; telas básicas) |
| REQ-GER-02 | Exclusão lógica + auditoria de inclusão/alteração/exclusão | | PARCIAL (cidadão e vacina com `audit_log` e exclusão lógica, testado; demais entidades pendentes) |
| REQ-GER-03 | Cadastro de cidadão padrão CNS | MS | PARCIAL (cadastro, validação CNS/CPF e duplicidade no banco, testado; consulta CADSUS pendente) |
| REQ-GER-04 | Busca fonética; busca por CNS, nome, nome social, nascimento, mãe | | PARCIAL (chave fonética feita) |
| REQ-GER-05 | Importar SIGTAP e CBO | MS | PARCIAL (leitor de layout; sem carga no banco) |
| REQ-GER-06 | Importar CNES (unidades, profissionais, equipes) | MS | PARCIAL (tags provisórias) |
| REQ-GER-07 | Login com escolha de perfil e estabelecimento | | FEITO (sessão assinada, 2 etapas; sem rate limit/2FA ainda) |
| REQ-GER-08 | Grupos de acesso/perfis/permissões (RBAC no backend) | | PARCIAL (5 perfis fixos checados no servidor; sem tela de gestão) |
| REQ-GER-09 | Log de erros em tabela; versão visível; logotipo; busca de módulos; menu touch | | PARCIAL |
| REQ-GER-10 | API REST para interoperabilidade; multi-estabelecimento | | PENDENTE |
| REQ-GER-11 | Oracle/PL-SQL homologável (TR) | | RISCO: adotado PostgreSQL; acesso via ORM com migrations |
| REQ-MS-01 | RNDS imunização (FHIR) | MS | PARCIAL (consulta real de profissional/paciente na RNDS homologação OK; documento RIA validado estruturalmente pela RNDS; envio final depende do número de solicitante do credenciamento; a tela de vacinação já monta o documento RIA e envia em homologação/produção quando há todos os dados e RNDS_SOLICITANTE; em mock segue simulando) |
| REQ-MS-02 | CADSUS/CNS consulta | MS | BLOQUEADO (credencial) |
| REQ-MS-03 | e-SUS APS CDS/LEDI exportação | MS | PARCIAL (vacinação: serialização Thrift + lote ZIP validados contra o IDL oficial; falta envio ao PEC real e demais fichas) |
| REQ-MS-04 | Hórus/BNDAF | MS | BLOQUEADO (credencial) |
| REQ-FAT-BPA | BPA-C/BPA-I | MS | PARCIAL (BPA-I gerado a partir dos atendimentos finalizados, com SIGTAP real carregada e validação de CBO/sexo/documento; tela /faturamento; BPA-C consolidado também gerado; importação no BPA Magnético oficial e rotina de consistência validadas em 10/12/2026; falta exportar ao SIA/gestor com dados reais) |
| REQ-FAT-AIH | SISAIH01, APAC, RAAS | MS | PENDENTE (obter layouts públicos) |

## Atenção Primária / Vigilância (UBS.pdf, §1.1.2)
Cadastros · **Agendamento de consultas: PARCIAL** (geração de horários, marcação sem duplicidade garantida no banco, cancelamento, bloqueio de inativos e de horário passado; sem exames, cotas, feriados nem lista de espera) · Agendamento de exames · Lista de espera · Procedimentos · PEP · Odontológico · Acolhimento ·
Pronto atendimento/classificação de risco · Fichas e-SUS · App ACS · App ACE · Imunização PNI/RNDS · Saúde mental/RAAS ·
Pré-natal · Crônicos/Framingham · Veículos/viagens · Vigilância sanitária · Vigilância alimentar (SISVAN) · Estoque ·
Demanda judicial · SMS · Correio interno · Call center · Transparência · Portal do cidadão · Laboratório · Painel de chamada ·
Regulação · Ouvidoria · Painel estatístico · Internação/AIH · Faturamento SUS. **Todos PENDENTES** exceto o que consta acima.

## Hospitalar (HOSPITALAR.PDF, §2.4.1)
Senha/totem · Painel de chamada · Acolhimento/classificação · Pronto-socorro · Central de marcação · Ambulatório · Internação ·
PEP · Diretoria clínica · Centro cirúrgico · Unidades · Estoque/farmácia · Laboratório · Faturamento BPA/APAC · Faturamento AIH ·
Usuários/acesso · SAME · Editor de documentos · EAD · Indicadores · Low-code · PACS/DICOM · Visualizador web. **Todos PENDENTES.**

Roteiro: fatia vertical (cadastro → vacina → RNDS/e-SUS) antes de ampliar. Nenhum módulo é declarado pronto sem teste.

## Hospitalar: núcleo de internação (2026-12-10)
Leitos, admissão (caráter, CID, procedimento SIGTAP), bloqueio de leito/paciente ocupado (índices únicos parciais), transferência, alta com motivo, mapa de leitos (`/internacao`) e histórico, com RBAC e auditoria. Testes em PostgreSQL real (5). Telas em `/internacao` (internar, transferir, alta, novo leito; verificadas no navegador). Pendente: AIH/SISAIH01, prescrição e evolução hospitalar, centro cirúrgico, UTI, fila de regulação.

## Vigilância: notificação de agravos (2026-12-10)
Registro local de notificação (CID-10, prazo imediata/semanal, datas de sintomas e notificação, classificação suspeito/confirmado/descartado com encerramento), bloqueio de duplicidade (paciente+agravo+dia), lista dos últimos 60 dias em `/vigilancia`, RBAC e auditoria. Testes em PostgreSQL real (3) e tela verificada no navegador. **Pendente:** ficha SINAN completa por agravo, lista oficial de agravos de notificação compulsória, exportação/envio ao SINAN.

## Laboratório (2026-12-10)
Pedido de exame restrito ao grupo 02.02 da SIGTAP (nome congelado no pedido), fila, coleta e lançamento de resultado (só após a coleta, imutável depois), `/laboratorio`, RBAC (solicitar: médico/enfermeiro/admin; processar: enfermeiro/admin) e auditoria. Testes em PostgreSQL real (3). **Pendente:** perfil próprio de laboratório/bioquímico, valores de referência por exame, equipamentos/LIS, envio de resultado à RNDS. Tela não verificada no navegador (só build).

## Fila de atendimento e painel de chamada (2026-12-10)
Emissão de senha (N normal / P prioritária, numeração diária sem repetição sob concorrência), chamada pelo guichê (prioritária primeiro, depois ordem de emissão; `FOR UPDATE SKIP LOCKED` impede dois guichês chamarem a mesma), encerramento (atendida/ausente), `/fila` e `/painel` (TV: senha, guichê, anteriores, aguardando; atualiza a cada 5 s; sem nome nem documento). Testes em PostgreSQL real (4, incluindo concorrência) e telas verificadas no navegador. **Pendente:** voz/som da chamada, impressão do ticket, vínculo da senha ao cidadão/agenda, painel sem login (hoje exige sessão), métricas de tempo de espera.

## Regulação (2026-12-10)
Encaminhamento a especialista (especialidade, CID-10, procedimento SIGTAP opcional, risco VERMELHO/AMARELO/VERDE/AZUL, justificativa clínica), fila de espera ordenada por risco e depois antiguidade com posição, agendamento (destino e data), conclusão, cancelamento com motivo, bloqueio de pedido duplicado em aberto por especialidade, `/regulacao`, RBAC e auditoria. Testes em PostgreSQL real (4) e criação verificada no navegador. **Pendente:** integração SISREG/central estadual, cotas por especialidade/unidade, regulador como perfil próprio (hoje médico/faturamento/admin), notificação ao paciente, contrarreferência.

## Hospitalar: prescrição e evolução (2026-12-10)
Na internação ativa: prescrição (medicamento/cuidado, dose, via, frequência; item não se edita nem apaga, só se suspende com motivo, mantendo histórico), evolução médica e de enfermagem (tipo vem do perfil do autor; imutável), prontuário da internação em `/internacao/[id]` (link no mapa de leitos), RBAC (prescrever: médico/admin; evoluir: médico/enfermeiro/admin) e auditoria da leitura. Registros bloqueados após a alta. Testes em PostgreSQL real (3) e telas verificadas no navegador. Administração de doses (checagem à beira-leito: só item ativo de internação ativa; cada registro imutável; resumo com total e última dose; médico/enfermeiro/admin; verificada no navegador). **Pendente:** vínculo com estoque (baixa), horários previstos/atrasos por frequência, dupla checagem, interação medicamentosa e alergias, prescrição por catálogo, impressão, centro cirúrgico, UTI, AIH/SISAIH01.

## AIH / SISAIH01 (hospitalar)
- Feito: tabela `aih` (dados exigidos além da internação), `salvarDadosAih` e `gerarLoteAih(competência)` que gera o arquivo de interface texto (registro 01, 1800 colunas, layout 07/2026). Internação sem dados completos vira pendência, nunca é gerada pela metade. Testes: posições (tests/aih.test.ts) e banco real (tests/aih-servico.test.ts).
- Validado (10/12/2026): registro de teste gerado por `scripts/gerar-aih-teste.ts` importado no SISAIH01 oficial 25.50 (Manutenção > Importar > Produção): "Importação Concluída", e a consulta ao banco do programa mostrou todos os campos (AIH, datas, procedimentos, CID, documentos, paciente, endereço, CNS) nas colunas certas. Falta rodar a consistência do programa (Processamento > Consistir Produção) e exportar, que não foram feitas.
- Pendente: conferir TP_DOC_PAC, códigos de motivo de saída (tabela embutida no programa) e tela de digitação dos dados da AIH; AIH de continuação/longa permanência, OPM, registro civil.

### SISAIH01: o que a consistência oficial ensinou (10/12/2026)
Rodando "Processamento > Consistir Produção" do SISAIH01 25.50 sobre arquivos gerados pelo sistema, a consistência apontou e o sistema passou a respeitar: dígito verificador da AIH = módulo 11 dos 12 primeiros dígitos (10 vira 0); 5º dígito da AIH não pode ser 0; data de saída deve ser anterior ao mês de apresentação (o lote é do mês seguinte às altas); TP_DOC_PAC é 1 PIS/PASEP, 2 identidade, 3 registro de nascimento, 5 ignorado, 6 matrícula (usamos 5); telefone (DDD + 9 dígitos) obrigatório; CEP deve ser compatível com município/UF; solicitante, responsável e autorizador devem ser documentos diferentes; bloco do executor (CBO do profissional, CNES do executor) obrigatório.
Restam duas mensagens na consistência do arquivo de teste: "CPF inválido" para o diretor clínico (a causa não foi identificada: reproduz com CPF e com CNS definitivo e provisório) e o aviso -43 "Data Autorização". A tabela de motivos de saída continua não confirmada.

## Centro cirúrgico e UTI
- Feito: salas e agendamento de cirurgia sem sobreposição (sala travada na transação; teste de duas marcações simultâneas), checklist de segurança cirúrgica (entrada, pausa, saída) exigido para iniciar e concluir, cancelamento com motivo, mapa do dia (/cirurgia). UTI: tipo de leito (enfermaria/UTI), escores SOFA, APACHE II e Glasgow com faixa validada e só para paciente em leito de UTI, painel (/uti). Testes em banco real (tests/cirurgia-uti.test.ts).
- Pendente: equipe cirúrgica (auxiliares, anestesista), mapa de materiais/OPM, ficha anestésica, descrição cirúrgica, balanço hídrico e ventilação mecânica na UTI, cálculo automático do SOFA, relatórios, e qualquer envio federal (essas informações alimentam a AIH e o CNES, ainda não integrados).
