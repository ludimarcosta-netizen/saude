# Rotinas do SIGSS (sistema antigo) × sistema novo

Levantado em 12/12/2026 em modo somente leitura: navegação pelas telas do SIGSS 18.34.1 (MV) e consultas ao banco antigo. Nada foi criado no antigo.
Volumes: agendamentos dos últimos 90 dias e totais históricos; "uso" ignora o que não tem registro.

## Como o antigo organiza o trabalho
Menu Atendimento > áreas (ACS, Agendamentos, Hospitalar, Laboratório, Estoque, Odonto, Pré-Natal, Recepção, Regulação, RAAS, SIPNI/SISVAN...). A rotina da UBS é guiada pela **agenda do dia**: unidade + data + profissional + CBO, lista com cor de risco, botões Chamar / Chegou? / Cancelar / Desmarcar / Faltante / Regulação / Imóvel / Interações / Curvas de crescimento, e a aba Atendimento só abre com o paciente escolhido.

## Matriz (ordenada pelo volume real)
| Rotina (tela SIGSS) | Volume | Estados / campos no antigo | No novo hoje | Lacuna |
|---|---|---|---|---|
| Visita domiciliar ACS (`tb_registro_visita_domiciliar`) | 249 mil | visita, motivo, desfecho, microárea | `/territorio` + `registrarVisita` | conferir telas e campos |
| Atividades ACS (`atividadesACS.jsp`, `tb_atv_acs`) | 79,6 mil | conservação, higiene, dengue, nova construção, conclusão, localização, início/fim; filtros por área/microárea/idade | não há tela equivalente | **tela de registro e consulta de atividades** |
| Triagem de enfermagem (`tb_triagem_enfermagem`) | 247 mil | peso, altura, temperatura, PA, glicemia capilar/prandial, cintura, quadril, perímetro cefálico, FR, pulso, SatO2, régua de dor, abdômen, **classificação de risco** | `triagem` com peso, altura, temperatura, PA, FC, FR, SatO2, glicemia, PC | cintura, quadril, régua de dor, **classificação de risco** |
| Agenda de consulta (`atendimentoConsultaAgenda2.jsp`, `tb_agendamento_consulta`) | 37,6 mil / 90 dias (10 mil urgência, 10 mil especializada, 2,6 mil odonto, 902 demanda imediata) | agendado, chegou, preparado, chamado, atendido, faltante, cancelado, desmarcado, observação, alta da observação, reconsulta, interconsulta | `/agenda` só lista, marca e cancela | **chegou, faltante, desmarcar, risco, urgência, filtro por profissional, abrir o atendimento** |
| Procedimentos ambulatoriais (`procedimentoAmbulatorial.jsp`) | 1,8 milhão | procedimento, profissional, data | `registrarProcedimentoAvulso` | conferir tela |
| Odontologia (`procedimentoOdontologico.jsp`) | 235 mil | procedimento por dente/face | odontograma + plano | conferir tela |
| Internação (`tb_hosp_internacao`) | 9,7 mil | leito, CID principal/secundário/causa, parto/aborto/RN, nascidos vivos/mortos, alta, transferência | `/internacao` | **dados de parto e recém-nascido, CID secundário, causa externa** (alimentam a AIH) |
| Fila de internação | 4 | aguardando, internar, excluir | não há | baixa prioridade (4 registros) |
| Recepção: fila, senha, painel | 28 e 50 | gerar/chamar senha, painel | `/fila` e `/painel` existem | já coberto |
| Acolhimento P.A. | 0 | — | — | não usado; não copiar |
| Regulação, estoque, laboratório, SIPNI, pré-natal | a medir | — | existem | conferir telas |

Correção: em mensagem anterior eu disse que o novo não tinha fila nem painel de chamada. Estava errado: `/fila` e `/painel` existem.

## Ordem de implementação
1. Agenda do dia (UBS): estados, risco, urgência, filtro por profissional, abrir atendimento.
2. Triagem: campos e classificação de risco que faltam.
3. ACS: registro de atividades.
4. Internação: dados de parto/RN, CID secundário e causa externa.
5. Conferir telas de procedimentos, odonto, laboratório, estoque e regulação.

## Andamento (12/12/2026)
Feito e testado: agenda do dia (chegou/risco/faltante/desmarcar/filtro por profissional), triagem (cintura, quadril, régua de dor, risco), ACS (campos da visita e painel `/acs`), internação (CID secundário, causas associadas, causa externa, clínica) e **alta com a tabela oficial de tipos de saída do SIH** (lida na tela de alta do SIGSS), com tipo de óbito, CID da causa da morte, CID final da alta, e o motivo de saída da AIH vindo da alta.
Ainda não ligado à AIH: classificação dos CIDs secundários (`DIAG_SEC_n_CLASS`) e os dados de parto/recém-nascido (`tb_hosp_internacao` do antigo).
Falta olhar: transferência entre leitos e de profissional responsável, evolução de enfermagem, atendimento médico/ambulatorial do hospital, despesas hospitalares, Cadastro/Emissão de AIH, laboratório, estoque, regulação, pré-natal, SIPNI, odontologia.

## Cobertura das demais rotinas (12/12/2026, só leitura no banco do SIGSS)
| Rotina SIGSS | Volume | No sistema novo |
|---|---|---|
| Evolução de enfermagem hospitalar | 152 mil | `registroEnfermagem` (prontuário) |
| Evolução médica hospitalar | 138 | `evolucao` |
| Laboratório (coletas, itens, resultados) | 12 mil coletas, 853 mil itens | `exameLab` (solicitação e resultado); bancadas, materiais e recipientes do SIGSS não copiados |
| Regulação | 2,4 mil | `encaminhamento` |
| Estoque (entradas, saídas, acertos) | 49 mil entradas, 291 mil saídas | `loteEstoque` e movimentação; empréstimo, adiantamento e etiquetas não copiados |
| Transferência entre leitos | 74 | já existe em `/internacao` |
| SISVAN | 19 | não existe (volume irrelevante) |
| Fila de internação / acolhimento PA | 4 / 0 | não copiados |
Lacunas reais restantes: telas de bancada/coleta do laboratório, empréstimo e adiantamento de estoque, SISVAN, detalhe do SISPRENATAL (exames e vacinas da gestante).
