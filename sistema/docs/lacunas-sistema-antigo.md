# Rotinas do sistema antigo × sistema novo (11/12/2026)

Volume = registros criados no último ano no sistema antigo (somente leitura). Ordem = prioridade de implantação (volume e peso no atendimento).

| # | Rotina do sistema antigo | Volume/ano | Sistema novo hoje | Ação |
|---|---|---|---|---|
| 1 | Hipótese diagnóstica (vários CIDs por atendimento) | 232 mil | só 1 `cid10` por atendimento | tabela `atendimento_diagnostico`, migrar |
| 2 | Requerimento de exames (pedido com itens) + resultados | 196 mil | `exame_lab` 1 exame/linha, sem migração | migrar pedidos e resultados |
| 3 | Receituário / medicamentos receitados | 146 mil | **não existe** (só prescrição hospitalar) | tabela `receita` + itens, tela e migração |
| 4 | Plano odontológico (odontograma/procedimentos por dente) | 149 mil | **não existe** | `odonto_procedimento` por dente/face |
| 5 | Chamada de pacientes (painel) | 97 mil | `senha` + `/painel` | conferir equivalência |
| 6 | Antropometria e triagem de enfermagem | 46 mil / 35 mil | **não existe** (necessário na ficha e-SUS: peso, altura, PA...) | `triagem` com sinais vitais |
| 7 | Visita domiciliar / ACS | 33 mil | **não existe** | ficha de visita (e-SUS) |
| 8 | Evolução de enfermagem | 32 mil | `evolucao` (hospitalar) | conferir e migrar |
| 9 | Prescrição médica hospitalar | 59 mil | `prescricao_item` | migrar |
| 10 | Pedidos de distribuição entre unidades | 6 mil | **não existe** | pedido/remessa entre estoques |
| 11 | Cadastro domiciliar / família | — | **não existe** | cadastro domiciliar e individual (e-SUS) |
| 12 | Anexos (`tb_arquivos`, 1,3 mi) | — | **não existe** | armazenamento de arquivos |
| 13 | Cotas/convênios de agenda | — | `agenda_horario` simples | avaliar necessidade |

Decisão de modelagem: cada rotina entra com tabela própria ligada a `atendimento`/`cidadao`/`estabelecimento` (FKs reais, auditoria), migração idempotente do histórico do último ano e teste com PostgreSQL real.
