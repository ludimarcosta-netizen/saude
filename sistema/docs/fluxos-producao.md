# Fluxos × exportação ao Ministério da Saúde (auditoria de 11/12/2026)

Objetivo: do primeiro contato na UBS à alta hospitalar, cada rotina precisa alimentar o instrumento certo do Ministério, com os campos que ele exige, **capturados na hora do atendimento** (e não cobrados do operador no fim do mês). A produção (SIA/SIH) é o que paga as contas.

Decisão vigente do usuário: **nada é enviado ao Ministério** por esta frente. Tudo foi validado localmente (BPA Magnético, SISAIH01, PEC de treinamento) e contra dados públicos do DATASUS.

## 1. Achados da auditoria (com evidência)

### 1.1 Conferência contra o que o município realmente faturou (SIA, competência 09/2026)
Fonte: `PAGO2609.dbc` (SIA-SUS, GO) filtrado pelos 7 CNES do município × `tb_*` do sistema antigo × `saude_migrado`.

| Unidade (CNES) | SIA 09/2026 (unid.) | Gerado pelo sistema novo antes desta auditoria | Antigo reconstruído com as 4 fontes |
|---|---|---|---|
| Hospital 2438410 | 16.612 (R$ 83,3 mil) | 1.947 (e incluía PAB) | **16.598 (99,9%)** |
| Centro de Especialidades 4486110 | 1.950 (R$ 25,0 mil) | 1.853 | 2.561 (ver risco de imagem abaixo) |
| Campo Verde 9013555 | 1.121 | 1.633 (com PAB) | 1.229 |
| Centro de Saúde 2382512 | 504 | 811 (com PAB) | 552 |
| Ragagnin 7743246 | 59 | 403 (quase tudo PAB) | 91 |
| CEAMI 5474833 | 414 | **0** | 201 (+175 aguardando CBO do profissional) |
| CISM 8178887 | 155 | **0** | 159 |

A última coluna é a saída do gerador novo (`scripts/resumo-producao.ts 202609`) sobre o histórico migrado do antigo (181,6 mil linhas de produção, competências de apresentação 09/2026 a 12/2026).

Conclusão: o BPA do sistema novo cobrava **cerca de 12% do que o hospital fatura** e nada de CEAMI/CISM, e ainda incluía procedimentos que não vão ao SIA.

### 1.2 Causas (todas confirmadas no código ou nos dados)
1. **Um procedimento por atendimento.** `atendimento.procedimento` guarda um código só, e a migração escolheu "o primeiro". O sistema antigo tinha quatro fontes de produção (ver `vw_relat_faturamento_ambulat`): agenda/consulta (`tb_agendamento_consulta`, que carrega o procedimento da consulta: urgência `0301060061`, consulta especializada `0301010072`, consulta de nível superior `0301010048`), procedimentos realizados (`tb_procedimentos_realizados`), odontologia (`tb_procedimentos_odontologicos`) e exames (`tb_itens_exames`, faturados no CNES do **prestador**, não no do solicitante).
2. **Exames laboratoriais não entravam no BPA.** `exame_lab` (97,6 mil migrados) nunca alimentava o faturamento; só em 09/2026 eram ~11,3 mil exames faturados.
3. **Procedimentos da Atenção Básica (financiamento 01 PAB) entravam no BPA.** No SIA do município nenhum procedimento PAB aparece; eles vão pelo e-SUS APS (SISAB). Rodando a regra sobre o antigo, 13,8 mil unidades/mês de PAB nas quatro UBS seriam enviadas por engano ao SIA (aferição de PA, consulta médica da APS, restaurações etc.).
4. **BPA-C e BPA-I sorteavam os mesmos atendimentos.** Enviados os dois arquivos, tudo contaria em dobro. A SIGTAP traz o instrumento de registro de cada procedimento (`rl_procedimento_registro`: 01 BPA-C, 02 BPA-I, 03–05 AIH, 06–07 APAC, 08–09 RAAS, 10 e-SUS APS), mas o importador não carregava essa relação.
5. **Sem competência de apresentação.** O antigo grava `competencia` (do atendimento) e `competencia_apresentacao` (do faturamento). Atendimento finalizado depois do fechamento do mês ficava de fora ou duplicava.
6. **Regras da SIGTAP admitidamente não aplicadas**: idade mínima/máxima, quantidade máxima por execução.

### 1.3 Regra de roteamento (obtida dos dados reais e conferida no SIA)
| Condição do procedimento na SIGTAP | Destino |
|---|---|
| Financiamento 01 (PAB) | **Não vai ao SIA**: e-SUS APS/SISAB |
| Registro inclui 02 (BPA-I) mas não 01 | BPA-I |
| Registro inclui 01 (BPA-C) | BPA-C (se também aceita 02, vai só no C: nunca nos dois) |
| Só AIH, APAC ou RAAS | Fora do BPA (instrumento próprio) |
| Fora da SIGTAP carregada | Pendência |

## 2. Matriz fluxo × instrumento

Legenda: ✅ feito e testado · 🟡 parcial · ⛔ bloqueado/externo · ❌ lacuna.

| Fluxo | Instrumento do MS | Campos exigidos | Capturados no ponto de atendimento? | Estado |
|---|---|---|---|---|
| Cadastro do cidadão | e-SUS (Cadastro Individual), CADSUS | CNS/CPF, nome, nascimento, sexo, raça/cor, nacionalidade, município de nascimento, endereço, contato | sim (tela de paciente) | 🟡 CADSUS ⛔ credencial |
| Território (família/domicílio) | e-SUS (Cadastro Domiciliar) | tipo de imóvel, localização, moradia, microárea, INE | sim (Território); 4,1 mil domicílios migrados sem esses campos | 🟡 depende de preenchimento |
| Recepção/agenda/senha | — (alimenta o procedimento da consulta) | procedimento da consulta, CBO | consulta: padrão por unidade/CBO ao finalizar (hospital+médico = urgência `0301060061`; especialidades+médico = `0301010072`; nível superior = `0301010048`); o profissional pode trocar | 🟡 |
| Acolhimento/triagem | e-SUS (medições), BPA (`0301100039` etc.) | peso, altura, PA, glicemia | sim | ✅ (procedimentos PAB: e-SUS) |
| Consulta médica/enfermagem/nível superior UBS | e-SUS APS (PAB) | CID/CIAP, conduta, CBO, CNS do profissional | sim; CID principal | 🟡 pendências de CNS/CBO dos profissionais |
| Consulta/urgência no hospital e ambulatório especializado | **BPA-C/BPA-I (SIA)** | CNES, CBO, procedimento (`0301060061`, `0301010072`, `0301010048`…), quantidade, idade | **antes: não**; agora cada atendimento finalizado grava 1+ procedimentos (principal, adicionais ou padrão da unidade) | 🟡 falta validar em uso real e treinar |
| Odontologia | e-SUS odonto (PAB) e BPA (MAC/CEO) | dente/face, procedimento | sim (plano e odontograma); `encaminhamentos_odonto` e `vigilancia_bucal` ainda não capturados | 🟡 |
| Vacinação | RNDS (RIA), e-SUS vacinação | imunobiológico, lote, dose, estratégia | sim | 🟡 RNDS produção ⛔ decisão de não enviar |
| Visita domiciliar ACS/ACE | e-SUS (Visita Domiciliar) | motivo, desfecho, microárea | sim | ✅ no PEC de treinamento |
| Exames laboratoriais | **BPA-C no CNES do laboratório** | procedimento 02.02, CBO executor, quantidade | **antes: não**; agora cada exame com resultado vira produção do laboratório | ✅ (esta auditoria) |
| Farmácia/receita | BNAFAR (posição, entrada, saída, dispensação), e-SUS | CATMAT, lote, validade, CNPJ do fabricante | sim; 143 lotes com CATMAT/CNPJ inválidos | 🟡 ⛔ rotas de entrada/dispensação 404 no MS |
| Regulação | SISREG (externo) | CID, risco, procedimento | sim, local | ❌ integração |
| Pronto atendimento | BPA (urgência `0301060061`, administração `0301100012`) + e-SUS | CID, classificação de risco, CBO | atendimento médico = urgência (padrão); cada dose administrada grava `0301100012` | 🟡 |
| Procedimentos de enfermagem/avulsos (glicemia capilar, curativo, nebulização, RX…) | BPA-C/BPA-I | procedimento, quantidade, CBO | tela do paciente: "Registrar procedimento realizado" | 🟡 |
| Internação (admissão → alta) | **AIH / SISAIH01** | AIH, procedimento solicitado/realizado, CID principal/secundário, motivo de saída, documentos, CBO/CNS dos 3 profissionais | parcial: dados da AIH digitados depois | 🟡 ver §4 |
| Cirurgia/UTI | AIH (procedimentos especiais), CNES | equipe, OPM, diárias de UTI | parcial | ❌ equipe e OPM |
| Saúde mental (CISM) / CEAMI | RAAS-PSI e BPA | CID, modalidade, CBO | CEAMI/CISM faturam BPA no SIA (155 e 414 unid. em 09/2026) | ✅ produção entra pelo ledger; RAAS ❌ |
| Vigilância (notificação) | SINAN | ficha por agravo | só registro local | ⛔ layout NINDIN não validável |

## 3. O que esta auditoria implementou (tudo com teste em PostgreSQL real)
1. **Livro-razão `producao_ambulatorial`** (migração 0032): uma linha por procedimento executado (unidade executora, paciente, profissional, CNS/CBO, data, CID, origem, competência de apresentação). Gravação idempotente por `chave`.
2. **Quem alimenta**: `finalizarAtendimento` (um atendimento com procedimento) e `lancarResultado` do laboratório (exame liberado = produção do laboratório, no CNES de quem executou). Histórico: `scripts/legado/extrair-producao.py` (somente leitura no antigo, JSONL fora do repositório) + `scripts/migrar-producao.ts` (181,6 mil linhas carregadas em `saude_migrado`).
3. **SIGTAP com as regras que decidem o destino**: financiamento, registros (instrumentos), idade mín/máx em meses, quantidade máxima e exigências (CID, CNS, CPF, CBO). `importar-sigtap.ts` recarrega a tabela (competência 202611 carregada em `saude` e `saude_migrado`).
4. **Gerador BPA reescrito** (`src/server/faturamento.ts`): lê o livro-razão por competência de apresentação, roteia cada linha para um único instrumento (tabela do §1.3), valida CBO×procedimento, faixa de idade, quantidade máxima, sexo, CNS/CPF e, no BPA-I, preenche município de residência, raça/cor, nacionalidade, endereço, contato e caráter de atendimento (urgência = 02). Linha com defeito não entra no arquivo e aparece como pendência agrupada por motivo.
5. **Tela `/faturamento`**: resumo da competência (unidades no BPA-C, no BPA-I, fora do SIA por motivo, pendências por motivo) e histórico dos arquivos já baixados (competência, linhas, impressão digital SHA-256 em `envio_integracao`), para não enviar o mesmo arquivo duas vezes sem perceber.
6. **Escritores da produção ao vivo** (o que o hospital realmente fatura): atendimento com vários procedimentos (campo "Outros procedimentos") e procedimento padrão por contexto; dose administrada no pronto-atendimento (`0301100012`); procedimento avulso (tela do paciente) para glicemia, curativo, nebulização, RX e afins; exame laboratorial com resultado.
7. **Pendência na hora do atendimento**: ao finalizar, a mesma função de validação do faturamento roda e a tela avisa "este procedimento não será faturado (motivo)". Quem tem o dado corrige na hora.

Verificações: `tsc`, `eslint` (0 erros), `next build` e 164 testes passam; 2 testes de `estoque.test.ts` já falhavam antes (reproduzido com `git stash`; não relacionados).

## 4. Riscos e decisões que dependem do usuário
- **Competência 11/2026 (vence agora):** confirmar se o sistema antigo já enviou ou vai enviar. Se o antigo enviar, o novo NÃO deve enviar a mesma competência. Pelo sistema novo, 11/2026 daria: Hospital 18.902 un., Especialidades 2.419, Campo Verde 1.029, C. Saúde 305, Ragagnin 101, CISM 198, CEAMI 290.
- **Exames de imagem do Centro de Especialidades (4486110):** o antigo atribui a ele ~600 un./mês de ultrassom, mamografia e ecocardiograma (≈ R$ 39 mil) que o SIA de 09/2026 **não** pagou a esse CNES (provável execução por prestador externo contratado). Foram carregados como estavam no antigo. **Confirmar antes de enviar**; se forem de terceiros, excluir os exames de imagem desse CNES da carga.
- **Profissionais sem CNS/CBO** continuam sendo o maior bloqueio operacional (CEAMI: 175 linhas aguardando CBO; hospital: 1 sem CNS). Correção em `/usuarios`.
- **Códigos fora da SIGTAP 202611** (ex.: `0307010040`, `0301010080`, `0002030792`): ~270 linhas por unidade/mês viram pendência para o operador decidir; alguns parecem erro de digitação do antigo (`0002030792` × `0202030792`).
- **AIH: receita que o hospital não está recebendo (confirmado pelo usuário como problema de exportação).** O antigo registra o hospital 2438410 como executor de ~1.100 AIH em 2025 e 578 em 2026 até setembro (partos normais e cesarianas, colecistectomia, pneumonia, laqueadura…), com órgão emissor municipal `M520547001`, mas: `tb_aih_exportacao` está vazia, nenhum registro tem lote ou "paga", e o SIH-GO (RD 06–09/2026) não tem nenhuma AIH do CNES 2438410. Piso do valor perdido: R$ 148,8 mil em abr–set/2026 só com serviços hospitalares + profissionais (SH+SP, sem SADT/diárias/UTI), ≈ **R$ 25 mil/mês**. Além disso o preenchimento da saída das AIH caiu de 85 (abr) para 30 (set) e **zero em out/nov**: o fechamento da AIH parou de ser feito.
  - O que falta para exportar: (1) **faixa de numeração de AIH** autorizada ao município (o antigo não tem número: `aih_identificacao` é só o tipo "01"); o número tem 13 dígitos, 5º ≠ 0 e DV módulo 11; (2) preencher a saída (data, motivo) e o procedimento realizado no momento da alta; (3) resolver o erro de CPF do diretor clínico e o aviso -43 na consistência do SISAIH01; (4) confirmar a tabela de motivos de saída. O antigo já guarda procedimento, datas, caráter, CPF do diretor (`prsa_cpf_diretor`), solicitante e autorizador, que podem pré-preencher a `aih` nova.

- **Regra de corte (obrigatória antes do envio de 12/2026):** a produção do antigo só entra com data **anterior ao corte** (`migrar-producao.ts <arquivo> <AAAA-MM-DD>`; hoje carregado com corte 2026-12-11, provisório) e, depois da virada, só o sistema novo grava. Se os dois rodarem em paralelo, ou se um exame pedido no antigo tiver o resultado lançado no novo (15,3 mil `exame_lab` migrados seguem SOLICITADO), o mesmo ato pode ser faturado duas vezes. **O usuário precisa definir a data da virada.**
- **Linhas futuras:** o filtro do antigo não exige que a consulta/exame tenha sido realizado (só exclui faltou/cancelou/desmarcou). Linhas com data posterior ao corte são descartadas na carga (2.394 removidas); a competência aberta deve ser tratada como incompleta até o antigo parar.
- **Competência fechada:** o sistema avisa na tela quando há produção nova desde o último arquivo gerado, mas ainda **não existe "fechamento"** que carimbe as linhas enviadas (`lote_id` existe e não é preenchido) nem empurre atraso para a próxima competência. Reenvio de competência é manual.
- **Exames de imagem/RX por unidade:** o laboratório só aceita 02.02; RX/USG entram pelo "procedimento realizado" avulso. Não há exame de imagem com pedido→laudo.

## 5. Conferir periodicamente (o teste que importa)
Depois de cada competência processada, baixar `PAGO<AAMM>.dbc` (SIA, `ftp://ftp.datasus.gov.br/dissemin/publicos/SIASUS/200801_/Dados/`) e comparar por CNES e procedimento com o gerado. O procedimento está nos scripts descritos acima; qualquer diferença > 1% deve ser explicada.

## 6. Matriz de lacunas que continuam (não inventar)

- SISAIH01: CPF do diretor clínico acusa erro na consistência oficial (causa não identificada); aviso -43 "Data Autorização"; tabela de motivos de saída ainda não confirmada.
- APAC e RAAS: não implementados. No arquivo PA (BPA) de 09/2026 os 7 CNES só têm BPA-C e BPA-I; APAC e RAAS têm arquivos próprios no DATASUS (AQ/AM e PS/AD) que **não foram conferidos**. Conferir antes de concluir que o município não produz nada por esses instrumentos (CISM/CEAMI são candidatos a RAAS).
- Prestadores externos: exames de imagem solicitados pela UBS e executados fora (ex.: mamografia, ultrassom) não são produção da unidade solicitante; o sistema não os fatura.
- Decisão do usuário a registrar: se o sistema antigo já enviou ou vai enviar a competência 11/2026, para não duplicar.

## 7. Revisão do trecho internação → alta (código lido em 12/12/2026)
- **Admissão** (`internacao`): leito e paciente com índice único parcial (sem dupla ocupação), caráter, CID principal e procedimento solicitado. OK para a AIH.
- **Alta** (`darAlta`): grava só `motivoAlta` (MELHORADO, CURADO, TRANSFERENCIA, EVASAO, OBITO, OUTROS). **Não captura** o procedimento realizado nem o motivo de saída do SISAIH01 (código de 2 dígitos); isso fica numa segunda digitação em `/faturamento/aih`. Lacuna de simplicidade: o ideal é o médico informar procedimento realizado e CID secundário na própria alta. Bloqueado pela tabela de motivos de saída ainda não confirmada.
- **AIH**: o número agora é reservado da faixa cadastrada (campo em branco no formulário); sem faixa o sistema recusa com mensagem clara. Falta tela para o administrador cadastrar a faixa (hoje só a função `cadastrarFaixaAih`).
- **Cirurgia/UTI**: exigem procedimento SIGTAP e CID; não alimentam a AIH (procedimentos secundários, equipe e OPM não entram no SISAIH01 gerado, que leva só o procedimento principal).
- **Produção ambulatorial no hospital** (urgência, doses, exames) já passa pelo livro-razão; internados não geram BPA (a AIH cobre).

## 8. APAC e RAAS: o que os dados dizem (12/12/2026)
Nas 4 competências migradas (09/2026 a 12/2026), de ~180 mil linhas de produção, só **1 linha** pede exclusivamente APAC (`{07}`) e **nenhuma** pede só RAAS; os 6 casos com RAAS psicossocial (`{02,09,10}`) também aceitam BPA-I e já vão por ele. O CISM e o CEAMI produzem em BPA-C. Conclusão: hoje APAC/RAAS não são necessários para o volume real; o gerador deixa essas linhas visíveis como "outro instrumento" (contador na tela de faturamento), então qualquer crescimento aparece sem silêncio. Se a gestão do CISM passar a registrar RAAS (obrigatório para CAPS habilitado), isso deve ser tratado como nova frente. Os arquivos próprios de APAC/RAAS no DATASUS não foram baixados.
